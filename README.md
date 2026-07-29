# かさね札

ダブりとほしいものを二つの箱に並べ、共有相手のリストと重ねて交換候補を見つける日本語Webサービスです。

- 本番: https://kasane-fuda.yhay81.com
- 所有者: yhay81
- 公開範囲: 個人プロジェクトとして公開

## Product

作成者はシリーズ名、わたせる品、ほしい品、任意の条件を入力し、期限付き共有URLを作ります。共有相手は自分のリストをブラウザ内で重ね、双方が受け取れる候補を確認して提案文をコピーできます。

氏名・住所・電話・SNS・メール・写真・決済・配送情報は扱いません。共有カードは検索一覧へ掲載せず、URLを知る相手だけが見ます。

## Development

```powershell
npm ci
npx wrangler d1 migrations apply kasane-fuda --local
npm run dev
npm run check
npm test
npm run build
```

本番移行と配信:

```powershell
npx wrangler d1 migrations apply kasane-fuda --remote
npm run deploy
```
