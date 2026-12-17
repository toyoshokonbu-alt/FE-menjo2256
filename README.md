# 基本情報技術者試験（科目A免除・修了認定試験）過去問対策Webアプリ

静的 HTML / CSS / JavaScript のみで動作する過去問演習Webアプリです（API不要・`localStorage`で学習履歴を保存）。

## 起動方法

ブラウザのセキュリティ制限により、JSONファイルを読み込むには簡易HTTPサーバまたは静的ホスティング（GitHub Pages / Cloudflare Pages 等）経由で開く必要があります。

```bash
# Python 3 でローカル起動する場合
cd fe-menjo-app
python3 -m http.server 8000
# ブラウザで http://localhost:8000 を開く
```

## ディレクトリ構成

- `index.html` … メイン画面
- `css/style.css` … レスポンシブスタイル（PC・スマホ対応）
- `js/app.js` … 5つの出題モード・要復習・AIプロンプトコピー・localStorage管理
- `js/calc-drill.js` … 計算ドリルモード（数値ランダム自動生成エンジン）
- `data/index.json` … 実施回マニフェスト（過去問20回分・1,200問まで拡張可能）
- `data/2026_01.json`, `2026_06.json`, `2026_07.json`, `2026_12.json` … 令和8年4回分（240問）
- `images/` … 図表問題用の画像配置フォルダ（`images/2026_12_Q01.png` のように `問題ID.png` を置くだけで自動表示）

## 過去問を追加する方法（最大20回分・1,200問への拡張）

1. `data/YYYY_MM.json` を同じJSONスキーマで作成し、`data/` に配置します。
2. `data/index.json` の `exams` 配列に1エントリ追加するだけで、実施回別・分野別・全問ランダム・重複フィルタ・要復習に自動反映されます。
