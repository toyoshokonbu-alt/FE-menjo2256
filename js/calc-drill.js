/**
 * 計算ドリルモード（数値ランダム自動生成エンジン）
 * 基本情報技術者試験（科目A免除）の定番計算問題を動的に生成します。
 */
window.CalcDrill = (function () {
  const LABELS = ["ア", "イ", "ウ", "エ"];

  function randChoice(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function makeChoices(correctText, distractorTexts, correctReason, distractorReasons) {
    // 重複を排除して4択を組み立てる
    const seen = new Set([correctText]);
    const items = [{ text: correctText, isCorrect: true, reason: correctReason }];
    for (let i = 0; i < distractorTexts.length && items.length < 4; i++) {
      const t = distractorTexts[i];
      if (!seen.has(t)) {
        seen.add(t);
        items.push({ text: t, isCorrect: false, reason: distractorReasons[i] || "計算式または単位換算の誤りによる値です。" });
      }
    }
    const shuffled = shuffle(items);
    const correctIdx = shuffled.findIndex((x) => x.isCorrect);
    const answerLabel = LABELS[correctIdx];
    const choices = shuffled.map((x) => x.text);

    const lines = [`【正解：${answerLabel}】${correctReason}`];
    shuffled.forEach((item, idx) => {
      if (!item.isCorrect) {
        lines.push(`・${LABELS[idx]}（${item.text}）：${item.reason}`);
      }
    });

    return { choices, answer: answerLabel, explanation: lines.join("\n") };
  }

  // 1. データ転送時間
  function genTransfer(seq) {
    const fileMB = randChoice([15, 24, 30, 45, 60, 75, 90, 120]);
    const speedMbps = randChoice([10, 20, 40, 50, 100]);
    const effPct = randChoice([50, 60, 75, 80]);
    const eff = effPct / 100;
    // 1MB = 10^6 バイト, 1Mbps = 10^6 ビット/秒 として計算
    const bits = fileMB * 8; // Mbit
    const effSpeed = speedMbps * eff; // Mbps
    const sec = +(bits / effSpeed).toFixed(2);
    const fmt = (v) => (Number.isInteger(v) ? `${v} 秒` : `${+v.toFixed(2)} 秒`);

    const wrongByteForget = +(fileMB / effSpeed).toFixed(2);
    const wrongEffForget = +(bits / speedMbps).toFixed(2);
    const wrongEffMul = +((bits / speedMbps) * eff).toFixed(2);
    const wrongDouble = +(sec * 2).toFixed(2);

    const built = makeChoices(
      fmt(sec),
      [fmt(wrongByteForget), fmt(wrongEffForget), fmt(wrongEffMul), fmt(wrongDouble)],
      `ファイル容量は ${fileMB} Mバイト × 8 ＝ ${bits} Mビット。実効伝送速度は ${speedMbps} Mbps × ${eff} ＝ ${effSpeed} Mbps。よって転送時間は ${bits} ÷ ${effSpeed} ＝ ${fmt(sec)} です。`,
      [
        "バイトからビットへの換算（×8）を忘れた場合の誤答です。",
        "伝送効率（" + effPct + "%）を考慮せず最大速度で割った場合の誤答です。",
        "伝送効率で割るのではなく掛けてしまった場合の誤答です。",
        "単位換算を誤って2倍にしてしまった値です。"
      ]
    );

    return {
      id: `CALC_TRANSFER_${seq}`,
      exam_id: "CALC_DRILL",
      q_num: seq,
      category: "テクノロジ",
      question: `容量が ${fileMB} Mバイトのファイルを、伝送速度 ${speedMbps} Mビット／秒、伝送効率 ${effPct}％ の回線を使って転送するとき、転送にかかる時間は何秒か。ここで、1 Mバイト ＝ 10^6 バイト、1 Mビット ＝ 10^6 ビットとする。`,
      ...built,
      has_figure: false,
      figure_note: ""
    };
  }

  // 2. 並列・直列システムの稼働率
  function genAvailability(seq) {
    const type = randChoice(["parallel2", "series_parallel"]);
    if (type === "parallel2") {
      const r = randChoice([0.7, 0.8, 0.85, 0.9, 0.95]);
      const ans = +(1 - (1 - r) * (1 - r)).toFixed(4);
      const wSeries = +(r * r).toFixed(4);
      const wFail = +((1 - r) * (1 - r)).toFixed(4);
      const wMean = r;
      const wAlt = +(1 - (1 - r) * 0.5).toFixed(4);

      const built = makeChoices(
        String(ans),
        [String(wSeries), String(wFail), String(wMean), String(wAlt)],
        `並列システムの稼働率は 1 − (1 − R)^2 で求めます。1 − (1 − ${r})^2 ＝ 1 − ${+((1 - r) ** 2).toFixed(4)} ＝ ${ans} です。`,
        [
          "直列システム（R × R）として計算してしまった場合の誤答です。",
          "システム全体の不稼働率（(1 − R)^2）そのものを答えてしまった誤答です。",
          "1台あたりの稼働率をそのまま答えてしまった誤答です。",
          "並列化の効果を誤って計算した値です。"
        ]
      );
      return {
        id: `CALC_AVAIL_${seq}`,
        exam_id: "CALC_DRILL",
        q_num: seq,
        category: "テクノロジ",
        question: `稼働率がともに ${r} である2台のサーバを並列に接続したシステムがある。少なくとも1台が稼働していればシステム全体が稼働するとき、このシステム全体の稼働率はいくらか。`,
        ...built,
        has_figure: false,
        figure_note: ""
      };
    } else {
      const rA = randChoice([0.8, 0.9]);
      const rB = randChoice([0.8, 0.9, 0.95]);
      // Aを2台並列にしたものとBを直列接続
      const rApar = +(1 - (1 - rA) ** 2).toFixed(4);
      const ans = +(rApar * rB).toFixed(4);
      const wAllSeries = +(rA * rA * rB).toFixed(4);
      const wAllPar = +(1 - (1 - rA) ** 2 * (1 - rB)).toFixed(4);
      const wSimple = +(rA * rB).toFixed(4);
      const wSub = +(rApar - (1 - rB)).toFixed(4);

      const built = makeChoices(
        String(ans),
        [String(wAllSeries), String(wAllPar), String(wSimple), String(wSub)],
        `まず装置Aの2台並列部分の稼働率は 1 − (1 − ${rA})^2 ＝ ${rApar}。これと装置B（稼働率 ${rB}）が直列接続なので、全体の稼働率は ${rApar} × ${rB} ＝ ${ans} です。`,
        [
          "3台すべてを直列（R_A × R_A × R_B）として計算した誤答です。",
          "装置Bも含めてすべて並列として計算した誤答です。",
          "装置Aの二重化を無視して1台ずつ直列（R_A × R_B）とした誤答です。",
          "直列接続を掛け算ではなく引き算で処理した誤答です。"
        ]
      );
      return {
        id: `CALC_AVAIL_${seq}`,
        exam_id: "CALC_DRILL",
        q_num: seq,
        category: "テクノロジ",
        question: `稼働率 ${rA} の装置Aを2台並列に接続し、その後段に稼働率 ${rB} の装置Bを1台直列に接続したシステムがある。このシステム全体の稼働率はいくらか。`,
        ...built,
        has_figure: false,
        figure_note: ""
      };
    }
  }

  // 3. 磁気ディスク（セクタ・アクセス時間）計算
  function genDisk(seq) {
    const mode = randChoice(["access", "sector"]);
    if (mode === "access") {
      const rpm = randChoice([3000, 6000, 7500, 10000, 12000, 15000]);
      const seekMs = randChoice([4, 5, 6, 8, 10]);
      const oneRotMs = 60000 / rpm; // ms
      const avgRotMs = oneRotMs / 2;
      const trackKB = randChoice([20, 40, 50, 100]);
      const dataKB = randChoice([2, 4, 5, 10]);
      const transferMs = oneRotMs * (dataKB / trackKB);
      const totalMs = +(seekMs + avgRotMs + transferMs).toFixed(2);
      const fmt = (v) => `${+v.toFixed(2)} ミリ秒`;

      const wFullRot = +(seekMs + oneRotMs + transferMs).toFixed(2);
      const wNoTransfer = +(seekMs + avgRotMs).toFixed(2);
      const wNoSeek = +(avgRotMs + transferMs).toFixed(2);
      const wDouble = +(totalMs + avgRotMs).toFixed(2);

      const built = makeChoices(
        fmt(totalMs),
        [fmt(wFullRot), fmt(wNoTransfer), fmt(wNoSeek), fmt(wDouble)],
        `1回転の時間 ＝ 60,000ミリ秒 ÷ ${rpm} ＝ ${oneRotMs}ミリ秒。平均回転待ち時間 ＝ ${oneRotMs} ÷ 2 ＝ ${avgRotMs}ミリ秒。データ転送時間 ＝ ${oneRotMs} × (${dataKB} ÷ ${trackKB}) ＝ ${+transferMs.toFixed(2)}ミリ秒。合計 ＝ ${seekMs} ＋ ${avgRotMs} ＋ ${+transferMs.toFixed(2)} ＝ ${fmt(totalMs)} です。`,
        [
          "平均回転待ち時間を1/2回転ではなく1回転分で計算した誤答です。",
          "データ転送時間を足し忘れた場合の誤答です。",
          "平均位置決め時間（シーク時間）を足し忘れた場合の誤答です。",
          "回転待ち時間の計算を誤った値です。"
        ]
      );
      return {
        id: `CALC_DISK_${seq}`,
        exam_id: "CALC_DRILL",
        q_num: seq,
        category: "テクノロジ",
        question: `回転速度 ${rpm} 回転／分、平均位置決め時間 ${seekMs} ミリ秒、1トラック当たりの記憶容量 ${trackKB} kバイトの磁気ディスク装置がある。この装置で ${dataKB} kバイトのデータを1ブロックとして読み出すときの平均アクセス時間は何ミリ秒か。`,
        ...built,
        has_figure: false,
        figure_note: ""
      };
    } else {
      const sectorB = 512;
      const sectorsPerBlock = randChoice([4, 8]);
      const blockB = sectorB * sectorsPerBlock;
      const recB = randChoice([300, 400, 600, 700, 900]);
      const recCount = randChoice([100, 200, 300, 500]);
      const recsPerBlock = Math.floor(blockB / recB);
      const blocksNeeded = Math.ceil(recCount / recsPerBlock);
      const sectorsNeeded = blocksNeeded * sectorsPerBlock;

      const wContinuous = Math.ceil((recB * recCount) / sectorB);
      const wBlocksOnly = blocksNeeded;
      const wWrongCeil = Math.ceil(recCount / (blockB / recB)) * sectorsPerBlock;
      const wPlusOne = sectorsNeeded + sectorsPerBlock;

      const built = makeChoices(
        `${sectorsNeeded} セクタ`,
        [`${wContinuous} セクタ`, `${wBlocksOnly} セクタ`, `${wWrongCeil} セクタ`, `${wPlusOne} セクタ`],
        `1ブロック ＝ ${sectorB} × ${sectorsPerBlock} ＝ ${blockB} バイト。ブロックをまたがないため、1ブロックに格納できるレコード数は floor(${blockB} ÷ ${recB}) ＝ ${recsPerBlock} 件。${recCount} 件の格納に必要なブロック数は ceil(${recCount} ÷ ${recsPerBlock}) ＝ ${blocksNeeded} ブロック。よって必要セクタ数は ${blocksNeeded} × ${sectorsPerBlock} ＝ ${sectorsNeeded} セクタです。`,
        [
          "ブロックをまたいで隙間なく詰め込めると誤認して計算した誤答です。",
          "必要ブロック数をそのままセクタ数として答えてしまった誤答です。",
          "1ブロック当たりのレコード数を切り捨てずに小数で割った誤答です。",
          "ブロック数の端数処理を誤って1ブロック余計に数えた値です。"
        ]
      );
      return {
        id: `CALC_DISK_${seq}`,
        exam_id: "CALC_DRILL",
        q_num: seq,
        category: "テクノロジ",
        question: `1セクタが ${sectorB} バイト、${sectorsPerBlock} セクタを1ブロックとする磁気ディスクに、1件 ${recB} バイトのレコードを ${recCount} 件格納したい。レコードはブロックをまたいで格納しないものとするとき、最小で何セクタ必要か。`,
        ...built,
        has_figure: false,
        figure_note: ""
      };
    }
  }

  // 4. NTP時刻ずれ（オフセット）計算
  function genNTP(seq) {
    // クライアント時刻 = サーバ時刻 + offset（offset > 0 ならクライアントが進み、offset < 0 なら遅れ）
    const offsetMs = randChoice([-60, -40, -30, -20, 20, 30, 40, 60]);
    const delayOneWay = randChoice([10, 15, 20, 25]);
    const procMs = randChoice([5, 10]);

    // T1: クライアント送信時刻（基準 1000ms）
    const t1 = 1000;
    // サーバ真時刻 = クライアント時刻 - offsetMs
    const t2 = t1 - offsetMs + delayOneWay;
    const t3 = t2 + procMs;
    const t4 = t3 + offsetMs + delayOneWay;

    // 公式: サーバから見たクライアントのずれ = ((T1 - T2) + (T4 - T3)) / 2 = offsetMs
    // 補正量（サーバに合わせるためにクライアントに加える値） = ((T2 - T1) + (T3 - T4)) / 2 = -offsetMs
    const adjust = -offsetMs;
    const dirText = (val) => (val > 0 ? `${val} ミリ秒進める` : `${Math.abs(val)} ミリ秒遅らせる`);
    const correctText = dirText(adjust);
    const wRev = dirText(-adjust);
    const wHalf = dirText(adjust / 2);
    const wDouble = dirText(adjust * 2);
    const wRound = `${(t4 - t1) - (t3 - t2)} ミリ秒進める`;

    const built = makeChoices(
      correctText,
      [wRev, wHalf, wDouble, wRound],
      `NTPの時刻補正量 θ ＝ ((T2 − T1) ＋ (T3 − T4)) ÷ 2 ＝ ((${t2} − ${t1}) ＋ (${t3} − ${t4})) ÷ 2 ＝ (${t2 - t1} ＋ (${t3 - t4})) ÷ 2 ＝ ${adjust} ミリ秒。したがってクライアントの時計を「${correctText}」必要があります。`,
      [
        "進める・遅らせるの符号を逆にしてしまった誤答です。",
        "片道遅延や割り算を二重に行って半分にしてしまった誤答です。",
        "2で割るのを忘れた場合の誤答です。",
        "往復伝搬遅延時間 δ ＝ (T4 − T1) − (T3 − T2) を答えてしまった誤答です。"
      ]
    );

    const fmtT = (ms) => `12:00:01.${String(ms - 1000).padStart(3, "0")}`;
    // t2, t3 が1000未満になる場合も正しくフォーマット
    const fmtClock = (totalMs) => {
      const baseSec = 1;
      const ms = totalMs - 1000;
      if (ms >= 0) {
        return `12:00:0${baseSec}.${String(ms).padStart(3, "0")}`;
      }
      return `12:00:00.${String(1000 + ms).padStart(3, "0")}`;
    };

    return {
      id: `CALC_NTP_${seq}`,
      exam_id: "CALC_DRILL",
      q_num: seq,
      category: "テクノロジ",
      question: `NTPを用いてクライアントの時刻をサーバに同期させる。往路と復路の通信遅延時間が等しいと仮定したとき、次のタイムスタンプが得られた。クライアントの時計をどのように補正すればよいか。\n・クライアント送信時刻 T1：${fmtClock(t1)}\n・サーバ受信時刻 T2：${fmtClock(t2)}\n・サーバ返信時刻 T3：${fmtClock(t3)}\n・クライアント受信時刻 T4：${fmtClock(t4)}`,
      ...built,
      has_figure: false,
      figure_note: ""
    };
  }

  // 5. 最大利益（線形計画法）
  function genProfit(seq) {
    // 2つの制約の交点が整数になるように設計
    const scenarios = [
      { pA: 1800, pB: 2500, r1A: 2, r1B: 3, r1Max: 240, r2A: 3, r2B: 1, r2Max: 180 },
      { pA: 2000, pB: 3000, r1A: 1, r1B: 2, r1Max: 160, r2A: 3, r2B: 2, r2Max: 240 },
      { pA: 1500, pB: 2200, r1A: 2, r1B: 1, r1Max: 140, r2A: 1, r2B: 2, r2Max: 160 },
      { pA: 2400, pB: 3200, r1A: 2, r1B: 3, r1Max: 180, r2A: 2, r2B: 1, r2Max: 100 },
      { pA: 3000, pB: 4000, r1A: 3, r1B: 2, r1Max: 210, r2A: 1, r2B: 2, r2Max: 150 }
    ];
    const s = randChoice(scenarios);
    // 頂点を全列挙
    const candidates = [
      { x: 0, y: 0 },
      { x: Math.floor(Math.min(s.r1Max / s.r1A, s.r2Max / s.r2A)), y: 0 },
      { x: 0, y: Math.floor(Math.min(s.r1Max / s.r1B, s.r2Max / s.r2B)) }
    ];
    const det = s.r1A * s.r2B - s.r1B * s.r2A;
    if (det !== 0) {
      const ix = (s.r1Max * s.r2B - s.r1B * s.r2Max) / det;
      const iy = (s.r1A * s.r2Max - s.r1Max * s.r2A) / det;
      if (ix >= 0 && iy >= 0) candidates.push({ x: Math.round(ix), y: Math.round(iy) });
    }
    const evaluated = candidates.map((c) => ({
      ...c,
      profit: c.x * s.pA + c.y * s.pB
    }));
    evaluated.sort((a, b) => b.profit - a.profit);
    const best = evaluated[0];
    const onlyA = evaluated.find((c) => c.y === 0 && c.x > 0);
    const onlyB = evaluated.find((c) => c.x === 0 && c.y > 0);

    const fmtYen = (v) => `${v.toLocaleString("ja-JP")} 円`;
    const distractors = [
      fmtYen(onlyA.profit),
      fmtYen(onlyB.profit),
      fmtYen(best.profit - s.pA * 5),
      fmtYen(best.profit + s.pB * 5)
    ];

    const built = makeChoices(
      fmtYen(best.profit),
      distractors,
      `制約式は ${s.r1A}x ＋ ${s.r1B}y ≦ ${s.r1Max}（原料P）、${s.r2A}x ＋ ${s.r2B}y ≦ ${s.r2Max}（原料Q）。2直線の交点（x＝${best.x}, y＝${best.y}）で利益が最大となり、${s.pA.toLocaleString()}×${best.x} ＋ ${s.pB.toLocaleString()}×${best.y} ＝ ${fmtYen(best.profit)} です。`,
      [
        `製品Aのみを最大数（${onlyA.x}個）生産した場合の利益です。`,
        `製品Bのみを最大数（${onlyB.y}個）生産した場合の利益です。`,
        "交点計算を誤った場合の利益です。",
        "一方の原料制約のみを考慮して超過生産してしまった場合の値です。"
      ]
    );

    return {
      id: `CALC_PROFIT_${seq}`,
      exam_id: "CALC_DRILL",
      q_num: seq,
      category: "ストラテジ",
      question: `製品Aと製品Bを生産し販売する。製品1個当たりの利益と、1個生産するのに必要な原料P・Qの消費量、および原料の1日当たりの供給上限は次のとおりである。1日の利益を最大にするとき、最大利益は何円か。\n・製品A：利益 ${s.pA.toLocaleString()}円／個、原料P ${s.r1A}kg、原料Q ${s.r2A}kg\n・製品B：利益 ${s.pB.toLocaleString()}円／個、原料P ${s.r1B}kg、原料Q ${s.r2B}kg\n・供給上限：原料P ${s.r1Max}kg、原料Q ${s.r2Max}kg`,
      ...built,
      has_figure: false,
      figure_note: ""
    };
  }

  // 6. 実効アクセス時間（キャッシュメモリ）
  function genCache(seq) {
    const cacheNs = randChoice([5, 10, 15, 20]);
    const mainNs = randChoice([60, 80, 100, 120]);
    const hitPct = randChoice([70, 80, 85, 90, 95]);
    const h = hitPct / 100;
    const ans = +(h * cacheNs + (1 - h) * mainNs).toFixed(2);
    const wRev = +((1 - h) * cacheNs + h * mainNs).toFixed(2);
    const wAdd = +(cacheNs + (1 - h) * mainNs).toFixed(2);
    const wAvg = +((cacheNs + mainNs) / 2).toFixed(2);
    const wMissOnly = +((1 - h) * mainNs).toFixed(2);

    const fmt = (v) => `${v} ナノ秒`;
    const built = makeChoices(
      fmt(ans),
      [fmt(wAdd), fmt(wMissOnly), fmt(wAvg), fmt(wRev)],
      `実効アクセス時間 ＝ ヒット率 × キャッシュ ＋ (1 − ヒット率) × 主記憶 ＝ ${h} × ${cacheNs} ＋ ${(1 - h).toFixed(2)} × ${mainNs} ＝ ${fmt(ans)} です。`,
      [
        "ミス時にキャッシュ＋主記憶の両方を加算する式（ヒット率をキャッシュに掛けていない）で計算した誤答です。",
        "キャッシュのアクセス時間（ヒット率 × キャッシュ）を足し忘れた誤答です。",
        "キャッシュと主記憶の単純平均を取ってしまった誤答です。",
        "ヒット率とミス率を逆にして計算した誤答です。"
      ]
    );
    return {
      id: `CALC_CACHE_${seq}`,
      exam_id: "CALC_DRILL",
      q_num: seq,
      category: "テクノロジ",
      question: `キャッシュメモリのアクセス時間が ${cacheNs} ナノ秒、主記憶のアクセス時間が ${mainNs} ナノ秒、キャッシュメモリのヒット率が ${hitPct}％ のとき、実効アクセス時間は何ナノ秒か。`,
      ...built,
      has_figure: false,
      figure_note: ""
    };
  }

  // 7. M/M/1 待ち行列
  function genQueue(seq) {
    const rho = randChoice([0.5, 0.6, 0.75, 0.8]);
    const ts = randChoice([0.2, 0.4, 0.5, 1.0, 2.0]);
    const wait = +( (rho / (1 - rho)) * ts ).toFixed(2);
    const resp = +( wait + ts ).toFixed(2);
    const wWrongFormula = +( rho * ts + ts ).toFixed(2);
    const wInverse = +( ((1 - rho) / rho) * ts + ts ).toFixed(2);

    const fmt = (v) => `${v} 秒`;
    const built = makeChoices(
      fmt(resp),
      [fmt(wait), fmt(wWrongFormula), fmt(wInverse), fmt(+(resp * 2).toFixed(2))],
      `M/M/1待ち行列の平均待ち時間は W ＝ {ρ ÷ (1 − ρ)} × Ts ＝ (${rho} ÷ ${(1 - rho).toFixed(2)}) × ${ts} ＝ ${wait}秒。平均応答時間はこれにサービス時間 Ts（${ts}秒）を加えた ${wait} ＋ ${ts} ＝ ${fmt(resp)} です。`,
      [
        "平均待ち時間 W のみを求め、自身のサービス時間 Ts を足し忘れた誤答です。",
        "待ち時間を ρ × Ts と誤って計算した場合の値です。",
        "ρ と (1 − ρ) の分子・分母を逆にしてしまった誤答です。",
        "応答時間を2倍にしてしまった誤答です。"
      ]
    );
    return {
      id: `CALC_QUEUE_${seq}`,
      exam_id: "CALC_DRILL",
      q_num: seq,
      category: "テクノロジ",
      question: `M/M/1 の待ち行列モデルに従う単一窓口のサーバにおいて、平均サービス時間が ${ts} 秒、窓口の利用率が ${rho} であるとき、リクエストが到着してから処理が完了するまでの平均応答時間は何秒か。`,
      ...built,
      has_figure: false,
      figure_note: ""
    };
  }

  // 8. 損益分岐点売上高
  function genBreakeven(seq) {
    const price = randChoice([500, 800, 1000, 2000]);
    const varRatio = randChoice([0.4, 0.5, 0.6, 0.75]);
    const varCost = price * varRatio;
    const margin = price - varCost;
    const fixedMan = randChoice([120, 150, 180, 240, 300]); // 万円
    const fixed = fixedMan * 10000;
    const beSales = Math.round(fixed / (1 - varRatio));
    const beMan = beSales / 10000;

    const wVarDiv = Math.round(fixed / varRatio) / 10000;
    const wNoVar = fixedMan;
    const wMul = Math.round(fixed * (1 - varRatio)) / 10000;
    const wUnits = Math.round(fixed / margin);

    const fmtMan = (v) => `${v.toLocaleString("ja-JP")} 万円`;
    const built = makeChoices(
      fmtMan(beMan),
      [fmtMan(wVarDiv), fmtMan(wNoVar), fmtMan(wMul), `${wUnits.toLocaleString("ja-JP")} 万円`],
      `変動費率は ${varCost} ÷ ${price} ＝ ${varRatio}。損益分岐点売上高 ＝ 固定費 ÷ (1 − 変動費率) ＝ ${fixedMan}万円 ÷ ${(1 - varRatio).toFixed(2)} ＝ ${fmtMan(beMan)} です。`,
      [
        "1 − 変動費率 ではなく変動費率そのもので割ってしまった誤答です。",
        "変動費を考慮せず固定費をそのまま答えてしまった誤答です。",
        "限界利益率で割るのではなく掛けてしまった誤答です。",
        "損益分岐点販売個数と売上高を取り違えた誤答です。"
      ]
    );
    return {
      id: `CALC_BE_${seq}`,
      exam_id: "CALC_DRILL",
      q_num: seq,
      category: "ストラテジ",
      question: `販売単価が ${price.toLocaleString()} 円、1個当たりの変動費が ${varCost.toLocaleString()} 円、月間の固定費が ${fixedMan} 万円の商品がある。この商品の月間損益分岐点売上高は何万円か。`,
      ...built,
      has_figure: false,
      figure_note: ""
    };
  }

  const GENERATORS = {
    transfer: genTransfer,
    availability: genAvailability,
    disk: genDisk,
    ntp: genNTP,
    profit: genProfit,
    cache: genCache,
    queue: genQueue,
    breakeven: genBreakeven
  };

  function generateSet(genre, count) {
    const keys = Object.keys(GENERATORS);
    const list = [];
    for (let i = 1; i <= count; i++) {
      const g = genre === "all" ? keys[(i - 1) % keys.length] : genre;
      const fn = GENERATORS[g] || genTransfer;
      list.push(fn(i));
    }
    return genre === "all" ? shuffle(list).map((q, idx) => ({ ...q, q_num: idx + 1 })) : list;
  }

  return { generateSet };
})();
