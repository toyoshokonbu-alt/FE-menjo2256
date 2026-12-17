/**
 * 基本情報技術者試験（科目A免除・修了認定試験）過去問対策Webアプリ
 * 拡張性設計：data/index.json に実施回を追加するだけで最大20回分（1,200問）以上へ自動対応
 */
(function () {
  "use strict";

  const STORAGE_KEY = "fe_menjo_app_state_v1";
  const CHOICE_LABELS = ["ア", "イ", "ウ", "エ"];

  // ==================== STATE ====================
  let manifest = null;
  let examsById = {};
  let allQuestions = [];
  let dedupStats = { total: 0, unique: 0, duplicates: 0 };

  let store = loadStore();

  // Active quiz session state
  let session = null;

  // ==================== DOM REFS ====================
  const $ = (id) => document.getElementById(id);
  const viewHome = $("view-home");
  const viewQuiz = $("view-quiz");
  const viewResult = $("view-result");
  const appNotice = $("app-notice");
  const globalShuffleToggle = $("global-shuffle-toggle");

  // ==================== STORAGE ====================
  function defaultStore() {
    return {
      settings: {
        shuffleChoices: false
      },
      // questionId -> { attempts, correct, lastCorrect, lastConfidence, reviewNeeded, reviewReason, updatedAt }
      history: {}
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultStore();
      const parsed = JSON.parse(raw);
      return {
        settings: { shuffleChoices: Boolean(parsed?.settings?.shuffleChoices) },
        history: parsed?.history && typeof parsed.history === "object" ? parsed.history : {}
      };
    } catch {
      return defaultStore();
    }
  }

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
      showToast("localStorageへの保存に失敗しました");
    }
  }

  // ==================== UTILITIES ====================
  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  function showNotice(html) {
    appNotice.innerHTML = html;
    appNotice.classList.remove("hidden");
  }

  function hideNotice() {
    appNotice.classList.add("hidden");
  }

  function switchView(name) {
    [viewHome, viewQuiz, viewResult].forEach((v) => v.classList.remove("active"));
    if (name === "home") viewHome.classList.add("active");
    if (name === "quiz") viewQuiz.classList.add("active");
    if (name === "result") viewResult.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function normalizeForDedup(text) {
    return (text || "")
      .replace(/\s+/g, "")
      .replace(/[、。，．・,.\-―ー「」『』（）()［］\[\]]/g, "")
      .toLowerCase();
  }

  function deduplicateQuestions(questions) {
    // 新しい実施回を優先して残す
    const seen = new Set();
    const out = [];
    for (const q of questions) {
      const key = normalizeForDedup(q.question) + "|" + normalizeForDedup((q.choices || []).join(""));
      if (!seen.has(key)) {
        seen.add(key);
        out.push(q);
      }
    }
    return out;
  }

  function getExamTitle(examId) {
    if (examId === "CALC_DRILL") return "計算ドリル";
    const meta = manifest?.exams?.find((e) => e.id === examId);
    return meta ? meta.title : examId;
  }

  // ==================== DATA LOADING ====================
  async function loadAllData() {
    try {
      const res = await fetch("data/index.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`data/index.json の読み込みに失敗しました (HTTP ${res.status})`);
      manifest = await res.json();

      const examPromises = (manifest.exams || []).map(async (meta) => {
        const r = await fetch(meta.path, { cache: "no-store" });
        if (!r.ok) throw new Error(`${meta.path} の読み込みに失敗しました (HTTP ${r.status})`);
        const questions = await r.json();
        examsById[meta.id] = questions;
        return { meta, questions };
      });

      const loaded = await Promise.all(examPromises);
      allQuestions = [];
      // 新しい回から順に結合
      for (const item of loaded) {
        allQuestions.push(...item.questions);
      }

      const uniqueList = deduplicateQuestions(allQuestions);
      dedupStats = {
        total: allQuestions.length,
        unique: uniqueList.length,
        duplicates: allQuestions.length - uniqueList.length
      };

      hideNotice();
      renderHome();
    } catch (err) {
      console.error(err);
      showNotice(
        `問題データの読み込みに失敗しました。ローカルファイル（<code>file://</code>）で直接開くとブラウザのセキュリティ制限でJSONを読み込めない場合があります。ローカルサーバ（例：<code>python -m http.server 8000</code>）または GitHub Pages / Cloudflare Pages 等から開いてください。<br><small>詳細: ${err.message}</small>`
      );
      $("loaded-summary").textContent = "データの読み込みに失敗しました";
    }
  }

  // ==================== HOME RENDERING ====================
  function renderHome() {
    globalShuffleToggle.checked = store.settings.shuffleChoices;

    const totalQ = allQuestions.length;
    const examCount = manifest?.exams?.length || 0;
    $("loaded-summary").textContent = `収録データ：${examCount}回分（全${totalQ}問） ／ data/index.json への追加で20回分（1,200問）まで拡張可能`;

    // KPIs & Category stats
    let answeredCount = 0;
    let totalAttempts = 0;
    let totalCorrect = 0;
    let wrongReview = 0;
    let unsureReview = 0;

    const catStats = {
      テクノロジ: { total: 0, correct: 0, attempts: 0 },
      マネジメント: { total: 0, correct: 0, attempts: 0 },
      ストラテジ: { total: 0, correct: 0, attempts: 0 }
    };

    for (const q of allQuestions) {
      if (catStats[q.category]) catStats[q.category].total++;
      const h = store.history[q.id];
      if (h && h.attempts > 0) {
        answeredCount++;
        totalAttempts += h.attempts;
        totalCorrect += h.correct;
        if (catStats[q.category]) {
          catStats[q.category].attempts += h.attempts;
          catStats[q.category].correct += h.correct;
        }
        if (h.reviewNeeded) {
          if (h.reviewReason === "wrong") wrongReview++;
          else unsureReview++;
        }
      }
    }

    const totalReview = wrongReview + unsureReview;
    $("kpi-answered").textContent = `${answeredCount} / ${totalQ}`;
    $("kpi-accuracy").textContent = totalAttempts > 0 ? `${Math.round((totalCorrect / totalAttempts) * 100)}%` : "--%";
    $("kpi-review").textContent = `${totalReview}問`;

    const mapCat = [
      ["テクノロジ", "T"],
      ["マネジメント", "M"],
      ["ストラテジ", "S"]
    ];
    for (const [catName, key] of mapCat) {
      const s = catStats[catName];
      const pct = s.attempts > 0 ? Math.round((s.correct / s.attempts) * 100) : 0;
      $(`stat-${key}`).textContent = s.attempts > 0 ? `${pct}% (${s.correct}/${s.attempts})` : `未解答 (全${s.total}問)`;
      $(`bar-${key}`).style.width = `${pct}%`;
    }

    // Dedup info
    $("dedup-info").textContent =
      dedupStats.duplicates > 0
        ? `重複フィルタON時：全${dedupStats.total}問 → ユニーク${dedupStats.unique}問（重複${dedupStats.duplicates}問を除外）`
        : `収録済み全${dedupStats.total}問（現時点で完全一致の重複なし）`;

    // Review breakdown
    $("review-breakdown").innerHTML = `<span>誤答：<strong>${wrongReview}問</strong></span><span>迷った正解：<strong>${unsureReview}問</strong></span>`;
    $("btn-start-review").disabled = totalReview === 0;

    // Exam list buttons
    const examListEl = $("exam-list");
    examListEl.innerHTML = "";
    for (const meta of manifest?.exams || []) {
      const qs = examsById[meta.id] || [];
      let done = 0;
      let latestCorrect = 0;
      for (const q of qs) {
        const h = store.history[q.id];
        if (h && h.attempts > 0) {
          done++;
          if (h.lastCorrect) latestCorrect++;
        }
      }
      const pct = qs.length > 0 ? Math.round((done / qs.length) * 100) : 0;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "exam-item-btn";
      btn.innerHTML = `
        <span class="exam-item-title">${meta.title}</span>
        <span class="exam-item-meta">${qs.length}問 ／ 解答済 ${done}問（直近正解 ${latestCorrect}）</span>
        <div class="exam-mini-bar"><div class="exam-mini-fill" style="width:${pct}%"></div></div>
      `;
      btn.addEventListener("click", () => {
        startQuiz({
          mode: "exam",
          modeLabel: meta.title,
          questions: qs.slice()
        });
      });
      examListEl.appendChild(btn);
    }
  }

  // ==================== QUIZ ENGINE ====================
  function prepareQuestionItem(q) {
    // 選択肢シャッフルに対応した表示用マッピングを生成
    const baseChoices = (q.choices || []).map((text, idx) => ({
      origLabel: CHOICE_LABELS[idx],
      text
    }));
    const ordered = store.settings.shuffleChoices ? shuffleArray(baseChoices) : baseChoices;
    const displayChoices = ordered.map((item, idx) => ({
      displayLabel: CHOICE_LABELS[idx],
      origLabel: item.origLabel,
      text: item.text,
      isCorrect: item.origLabel === q.answer
    }));
    return {
      raw: q,
      displayChoices,
      shuffled: store.settings.shuffleChoices,
      answered: false,
      selectedDisplayLabel: null,
      selectedOrigLabel: null,
      confidence: "sure", // "sure" | "unsure"
      isCorrect: false
    };
  }

  function startQuiz({ mode, modeLabel, questions }) {
    if (!questions || questions.length === 0) {
      showToast("対象の問題がありません");
      return;
    }
    session = {
      mode,
      modeLabel,
      items: questions.map(prepareQuestionItem),
      index: 0,
      correctCount: 0
    };
    switchView("quiz");
    renderQuestion();
  }

  function renderQuestion() {
    const item = session.items[session.index];
    const q = item.raw;
    const total = session.items.length;

    $("quiz-mode-label").textContent = session.modeLabel;
    $("quiz-progress-text").textContent = `${session.index + 1} / ${total}`;
    $("quiz-score-live").textContent = `正解 ${session.correctCount}`;
    $("quiz-progress-fill").style.width = `${((session.index + 1) / total) * 100}%`;

    $("q-id-badge").textContent = `${getExamTitle(q.exam_id)} 問${q.q_num}`;
    const catBadge = $("q-cat-badge");
    catBadge.textContent = q.category;
    catBadge.className = "badge badge-cat";
    if (q.category === "マネジメント") catBadge.classList.add("cat-m");
    else if (q.category === "ストラテジ") catBadge.classList.add("cat-s");
    else if (q.exam_id === "CALC_DRILL") catBadge.classList.add("cat-calc");

    const hist = store.history[q.id];
    const reviewBadge = $("q-review-badge");
    if (hist?.reviewNeeded) {
      reviewBadge.textContent = hist.reviewReason === "wrong" ? "要復習（前回誤答）" : "要復習（前回迷った）";
      reviewBadge.classList.remove("hidden");
    } else {
      reviewBadge.classList.add("hidden");
    }

    $("q-shuffle-indicator").classList.toggle("hidden", !item.shuffled);
    $("q-text").textContent = q.question;

    // Figure handling
    const figBox = $("q-figure-box");
    const figImg = $("q-figure-img");
    const aiFigWarn = $("ai-figure-warn");
    if (q.has_figure) {
      figBox.classList.remove("hidden");
      aiFigWarn.classList.remove("hidden");
      $("q-figure-filename").textContent = q.id;
      $("q-figure-note").textContent = q.figure_note ? `【図表メモ】${q.figure_note}` : "【図表メモ】公式PDFの図表を参照してください。";
      // images/<id>.png が配置されていれば自動表示
      figImg.classList.add("hidden");
      figImg.onload = () => figImg.classList.remove("hidden");
      figImg.onerror = () => figImg.classList.add("hidden");
      figImg.src = `images/${q.id}.png`;
    } else {
      figBox.classList.add("hidden");
      aiFigWarn.classList.add("hidden");
      figImg.removeAttribute("src");
    }

    // Confidence toggle
    updateConfidenceUI(item);

    // Choices
    const choicesEl = $("choices-list");
    choicesEl.innerHTML = "";
    item.displayChoices.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.disabled = item.answered;

      if (item.answered) {
        if (c.isCorrect) btn.classList.add("is-correct");
        else if (c.displayLabel === item.selectedDisplayLabel) btn.classList.add("is-wrong");
      }

      btn.innerHTML = `
        <span class="choice-label">${c.displayLabel}</span>
        <span class="choice-text"></span>
      `;
      btn.querySelector(".choice-text").textContent = c.text;
      btn.addEventListener("click", () => handleAnswer(c));
      choicesEl.appendChild(btn);
    });

    // Explanation panel
    const expPanel = $("explanation-panel");
    const aiHint = $("ai-mode-hint");
    if (item.answered) {
      expPanel.classList.remove("hidden");
      const banner = $("result-banner");
      const correctChoice = item.displayChoices.find((c) => c.isCorrect);
      const correctDisp = correctChoice ? correctChoice.displayLabel : q.answer;
      const origNote = item.shuffled ? `（元の選択肢：${q.answer}）` : "";

      if (item.isCorrect && item.confidence === "sure") {
        banner.className = "result-banner correct";
        banner.textContent = `〇 正解！（正解：${correctDisp}${origNote}）`;
      } else if (item.isCorrect && item.confidence === "unsure") {
        banner.className = "result-banner unsure-correct";
        banner.textContent = `△ 正解！（正解：${correctDisp}${origNote}）※「迷った（勘）」のため要復習リストに追加しました`;
      } else {
        banner.className = "result-banner wrong";
        banner.textContent = `✕ 不正解（あなたの解答：${item.selectedDisplayLabel} ／ 正解：${correctDisp}${origNote}）`;
      }

      $("explanation-text").textContent = q.explanation || "解説は準備中です。";
      aiHint.textContent = "解答後：問題文・選択肢・自分の解答・正解を埋め込み、根拠・誤答理由・他選択肢解説・類題1問を求めるプロンプトをコピーします。";
    } else {
      expPanel.classList.add("hidden");
      aiHint.textContent = "解答前：答えを直接言わずにヒントだけを求めるプロンプトをコピーします。";
    }

    // Nav buttons
    $("btn-prev-q").disabled = session.index === 0;
    $("btn-next-q").textContent = session.index === total - 1 ? "結果を見る →" : "次の問題 →";
  }

  function updateConfidenceUI(item) {
    const btnSure = $("btn-conf-sure");
    const btnUnsure = $("btn-conf-unsure");
    btnSure.classList.toggle("active", item.confidence === "sure");
    btnUnsure.classList.toggle("active", item.confidence === "unsure");
    btnSure.disabled = item.answered;
    btnUnsure.disabled = item.answered;
  }

  function handleAnswer(choiceObj) {
    const item = session.items[session.index];
    if (item.answered) return;

    item.answered = true;
    item.selectedDisplayLabel = choiceObj.displayLabel;
    item.selectedOrigLabel = choiceObj.origLabel;
    item.isCorrect = choiceObj.isCorrect;

    if (item.isCorrect) session.correctCount++;

    // 過去問は localStorage に保存（計算ドリルは毎回数値が変わるため履歴対象外）
    const q = item.raw;
    if (q.exam_id !== "CALC_DRILL") {
      const prev = store.history[q.id] || { attempts: 0, correct: 0 };
      const needReview = !item.isCorrect || item.confidence === "unsure";
      store.history[q.id] = {
        attempts: prev.attempts + 1,
        correct: prev.correct + (item.isCorrect ? 1 : 0),
        lastCorrect: item.isCorrect,
        lastConfidence: item.confidence,
        reviewNeeded: needReview,
        reviewReason: !item.isCorrect ? "wrong" : item.confidence === "unsure" ? "unsure_correct" : null,
        updatedAt: new Date().toISOString()
      };
      saveStore();
    }

    renderQuestion();
  }

  // ==================== AI PROMPT COPY ====================
  function buildAIPrompt(item) {
    const q = item.raw;
    const examLabel = `${getExamTitle(q.exam_id)} 問${q.q_num}（${q.category}）`;
    const choicesBlock = item.displayChoices.map((c) => `${c.displayLabel}：${c.text}`).join("\n");
    const figureBlock = q.has_figure
      ? `\n※この問題には図表が含まれています（図表メモ：${q.figure_note || "公式PDF参照"}）。添付したスクリーンショットもあわせて確認してください。\n`
      : "";

    if (!item.answered) {
      return [
        `基本情報技術者試験（科目A免除・修了認定試験）の以下の問題について、答えを直接言わずにヒントだけ教えてください。`,
        `考えるべき着眼点や、押さえるべき前提用語を簡潔に示してください。`,
        ``,
        `【出典】${examLabel}`,
        `【問題】`,
        q.question,
        figureBlock,
        `【選択肢】`,
        choicesBlock
      ]
        .filter((line) => line !== undefined)
        .join("\n");
    }

    const correctChoice = item.displayChoices.find((c) => c.isCorrect);
    const correctDisp = correctChoice ? `${correctChoice.displayLabel}（${correctChoice.text}）` : q.answer;
    const myChoice = item.displayChoices.find((c) => c.displayLabel === item.selectedDisplayLabel);
    const myDisp = myChoice ? `${myChoice.displayLabel}（${myChoice.text}）` : item.selectedDisplayLabel;
    const confLabel = item.confidence === "unsure" ? "迷った（勘）" : "自信あり";
    const judgeLabel = item.isCorrect ? "正解" : "不正解";

    return [
      `基本情報技術者試験（科目A免除・修了認定試験）の以下の問題を解きました。わかりやすく解説してください。`,
      ``,
      `【出典】${examLabel}`,
      `【問題】`,
      q.question,
      figureBlock,
      `【選択肢】`,
      choicesBlock,
      ``,
      `【自分の解答】${myDisp}（判定：${judgeLabel} ／ 解答前の自信度：${confLabel}）`,
      `【正解】${correctDisp}`,
      ``,
      `【教えてほしいこと】`,
      `1. 正解の理由（なぜこの選択肢が正しいのかの根拠）`,
      `2. 自分の誤答理由・つまずきポイント（正解していた場合も「迷った」点やひっかけポイントの補足）`,
      `3. 他の選択肢がそれぞれ何の用語・概念の説明か（簡潔な用語解説）`,
      `4. 理解できたか確認するための類題を1問（解答と解説もセットで）`
    ].join("\n");
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }

  // ==================== RESULT VIEW ====================
  function showResults() {
    const total = session.items.length;
    let sureCorrect = 0;
    let unsureCorrect = 0;
    let wrong = 0;

    session.items.forEach((it) => {
      if (it.answered && it.isCorrect && it.confidence === "sure") sureCorrect++;
      else if (it.answered && it.isCorrect && it.confidence === "unsure") unsureCorrect++;
      else wrong++;
    });

    const totalCorrect = sureCorrect + unsureCorrect;
    const rate = total > 0 ? Math.round((totalCorrect / total) * 100) : 0;

    $("result-mode-badge").textContent = session.modeLabel;
    $("result-title").textContent =
      session.mode === "exam"
        ? totalCorrect >= 36
          ? "合格基準クリア！（36問以上）"
          : "あと一歩！（合格基準：36問以上）"
        : "演習完了！";
    $("result-score-num").textContent = String(totalCorrect);
    $("result-score-den").textContent = `/ ${total} 問`;
    $("result-rate-line").textContent = `正答率：${rate}%`;

    $("r-sure-correct").textContent = `${sureCorrect}問`;
    $("r-unsure-correct").textContent = `${unsureCorrect}問`;
    $("r-wrong").textContent = `${wrong}問`;

    const reviewItems = session.items.filter((it) => !it.isCorrect || it.confidence === "unsure");
    $("btn-retry-wrong").disabled = reviewItems.length === 0;

    const listEl = $("result-item-list");
    listEl.innerHTML = "";
    session.items.forEach((it, idx) => {
      const div = document.createElement("div");
      div.className = "result-item";
      let pillClass = "status-ng";
      let pillText = it.answered ? "不正解" : "未解答";
      if (it.answered && it.isCorrect && it.confidence === "sure") {
        pillClass = "status-ok";
        pillText = "正解";
      } else if (it.answered && it.isCorrect && it.confidence === "unsure") {
        pillClass = "status-unsure";
        pillText = "迷った正解";
      }
      div.innerHTML = `
        <span class="result-item-q"><strong>#${idx + 1}</strong> [${it.raw.category}] ${escapeHtml(it.raw.question.slice(0, 60))}…</span>
        <span class="status-pill ${pillClass}">${pillText}</span>
      `;
      listEl.appendChild(div);
    });

    switchView("result");
  }

  function escapeHtml(str) {
    return (str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== EVENT LISTENERS ====================
  function bindEvents() {
    $("btn-home-logo").addEventListener("click", () => {
      renderHome();
      switchView("home");
    });

    globalShuffleToggle.addEventListener("change", () => {
      store.settings.shuffleChoices = globalShuffleToggle.checked;
      saveStore();
      showToast(store.settings.shuffleChoices ? "選択肢シャッフルをONにしました" : "選択肢シャッフルをOFFにしました");
    });

    // 分野別モード
    $("btn-start-category").addEventListener("click", () => {
      const cat = $("cat-select").value;
      const countVal = $("cat-count").value;
      const useDedup = $("cat-dedup").checked;
      let pool = allQuestions.filter((q) => q.category === cat);
      if (useDedup) pool = deduplicateQuestions(pool);
      pool = shuffleArray(pool);
      const count = countVal === "all" ? pool.length : Math.min(Number(countVal), pool.length);
      startQuiz({
        mode: "category",
        modeLabel: `分野別：${cat}`,
        questions: pool.slice(0, count)
      });
    });

    // 全問ランダム出題
    $("btn-start-random").addEventListener("click", () => {
      const count = Number($("rand-count").value);
      const useDedup = $("rand-dedup").checked;
      let pool = useDedup ? deduplicateQuestions(allQuestions) : allQuestions.slice();
      pool = shuffleArray(pool);
      startQuiz({
        mode: "random",
        modeLabel: `全問ランダム（${Math.min(count, pool.length)}問）`,
        questions: pool.slice(0, count)
      });
    });

    // 要復習モード
    $("btn-start-review").addEventListener("click", () => {
      const pool = allQuestions.filter((q) => store.history[q.id]?.reviewNeeded);
      if (pool.length === 0) {
        showToast("要復習の問題はありません");
        return;
      }
      startQuiz({
        mode: "review",
        modeLabel: `要復習モード（${pool.length}問）`,
        questions: shuffleArray(pool)
      });
    });

    // 計算ドリルモード
    $("btn-start-calc").addEventListener("click", () => {
      const genre = $("calc-genre").value;
      const count = Number($("calc-count").value);
      const qs = window.CalcDrill.generateSet(genre, count);
      startQuiz({
        mode: "calc",
        modeLabel: `計算ドリル（${count}問）`,
        questions: qs
      });
    });

    // Quiz controls
    $("btn-quit-quiz").addEventListener("click", () => {
      renderHome();
      switchView("home");
    });

    $("btn-conf-sure").addEventListener("click", () => {
      const item = session.items[session.index];
      if (!item.answered) {
        item.confidence = "sure";
        updateConfidenceUI(item);
      }
    });

    $("btn-conf-unsure").addEventListener("click", () => {
      const item = session.items[session.index];
      if (!item.answered) {
        item.confidence = "unsure";
        updateConfidenceUI(item);
      }
    });

    $("btn-prev-q").addEventListener("click", () => {
      if (session.index > 0) {
        session.index--;
        renderQuestion();
      }
    });

    $("btn-next-q").addEventListener("click", () => {
      if (session.index < session.items.length - 1) {
        session.index++;
        renderQuestion();
      } else {
        showResults();
      }
    });

    // AI Prompt Copy
    $("btn-copy-ai").addEventListener("click", async () => {
      const item = session.items[session.index];
      const prompt = buildAIPrompt(item);
      try {
        await copyToClipboard(prompt);
        showToast(
          item.answered
            ? "解説用AIプロンプトをコピーしました！Geminiに貼り付けてください"
            : "ヒント用AIプロンプトをコピーしました！Geminiに貼り付けてください"
        );
      } catch {
        showToast("クリップボードへのコピーに失敗しました");
      }
    });

    // Result actions
    $("btn-retry-wrong").addEventListener("click", () => {
      const targets = session.items
        .filter((it) => !it.isCorrect || it.confidence === "unsure")
        .map((it) => it.raw);
      startQuiz({
        mode: "review",
        modeLabel: `解き直し（${targets.length}問）`,
        questions: targets
      });
    });

    $("btn-result-home").addEventListener("click", () => {
      renderHome();
      switchView("home");
    });

    // Data Modal
    const modal = $("modal-data");
    $("btn-open-stats").addEventListener("click", () => modal.classList.remove("hidden"));
    $("btn-close-modal").addEventListener("click", () => modal.classList.add("hidden"));
    $("modal-backdrop").addEventListener("click", () => modal.classList.add("hidden"));

    $("btn-export-data").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fe_menjo_history_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("学習履歴をエクスポートしました");
    });

    $("input-import-data").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || typeof parsed.history !== "object") throw new Error("形式が不正です");
          store = {
            settings: { shuffleChoices: Boolean(parsed?.settings?.shuffleChoices) },
            history: parsed.history
          };
          saveStore();
          renderHome();
          modal.classList.add("hidden");
          showToast("学習履歴をインポートしました");
        } catch {
          showToast("JSONの読み込みに失敗しました");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    $("btn-reset-data").addEventListener("click", () => {
      if (!confirm("すべての学習履歴と要復習リストを削除しますか？")) return;
      store = defaultStore();
      saveStore();
      renderHome();
      modal.classList.add("hidden");
      showToast("学習履歴を初期化しました");
    });

    // PC Keyboard Shortcuts (1-4: ア〜エ, U: 迷った切替, Enter/ArrowRight: 次へ)
    document.addEventListener("keydown", (e) => {
      if (!viewQuiz.classList.contains("active") || !session) return;
      if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA") return;
      const item = session.items[session.index];
      if (!item.answered && ["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (item.displayChoices[idx]) handleAnswer(item.displayChoices[idx]);
      } else if (!item.answered && (e.key === "u" || e.key === "U")) {
        item.confidence = item.confidence === "sure" ? "unsure" : "sure";
        updateConfidenceUI(item);
      } else if (item.answered && (e.key === "Enter" || e.key === "ArrowRight")) {
        $("btn-next-q").click();
      }
    });
  }

  // ==================== INIT ====================
  bindEvents();
  loadAllData();
})();
