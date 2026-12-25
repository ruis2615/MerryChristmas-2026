# みんなのクリスマスツリー

訪れた人がひとり1回、飾りを作ってツリーに付けられる Web ゲームです。
Cloudflare Workers（静的ファイル配信と API）と Durable Objects（SQLite で保存、WebSocket で配信）で動きます。

## ローカルで動かす

    npm install
    npm run dev

## Cloudflare にデプロイする

    npx wrangler login
    npm run deploy

## 「ひとり1回」の仕組み

- ブラウザのクッキーで判定します。クッキーを消すか別のブラウザを使うと、もう一度飾れます。
- 連投の歯止めとして、同じ回線（IPアドレス）からは24時間で30個までです（`src/index.js` の `IP_DAILY_LIMIT`）。

## 補足

- ツリーはドラッグ、左右のボタン、矢印キーで360度回せます。
- 画面に表示するのは新しい順に 5,000 個までです（`MAX_SHOWN`）。
- すべて消してやり直すには、`src/index.js` の `idFromName('main')` の名前を変えて再デプロイします。
