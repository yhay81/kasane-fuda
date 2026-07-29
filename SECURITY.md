# Security

## Boundary

- Cloudflare Workers + Hono JSX + D1
- Cookieとログインなし
- 作成は1匿名セッション1日5枚まで
- カードIDは128-bit、管理鍵は256-bit
- 管理鍵はURLフラグメントで渡し、D1にはSHA-256ハッシュだけを保存
- 管理鍵比較は定数時間
- mutationはsame-origin、本文サイズ、Content-Typeを検証
- CSP、HSTS、COOP、CORP、no-referrer、frame denialを有効化

## Content safety

- 連絡先、URL、成人向け表現を公開入力で拒否
- 片側80種類、1項目32文字、メモ100文字まで
- 共有札は検索一覧へ掲載しない
- 異なる3匿名セッションの通報で自動非表示
- 管理URLから終了、再公開、即時削除が可能

## Reporting

脆弱性はGitHubのPrivate Vulnerability Reportingから報告してください。公開Issueへ秘密情報や実在の交換情報を書かないでください。
