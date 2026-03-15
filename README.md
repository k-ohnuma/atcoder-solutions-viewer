# AtCoder Solutions Viewer

AtCoder の editorial ページで、各問題の公式解説の下に [AtcoderSolutions](https://github.com/k-ohnuma/atcoder-solutions) の解説一覧を表示する Tampermonkey 用 userscript です。

![Screenshot](docs/screenshots.png)

## 対象ページ

- `https://atcoder.jp/contests/*/editorial*`

## セットアップ

1. `npm install`
2. `npm run build`
3. 生成された `dist/atcoder-solutions-viewer.user.js` を Tampermonkey に登録
