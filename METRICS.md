# Metrics

D1には匿名セッションID、操作名、対象カードID、日付、作成時刻だけを35日保持します。

## Events

- `visited`
- `card_created`
- `card_viewed`
- `compare_completed`
- `mutual_match_found`
- `proposal_copied`
- `card_shared`
- `list_downloaded`
- `returned`

## Funnel

1. 訪問
2. 札作成
3. 共有札閲覧
4. リスト照合
5. 相互一致
6. 提案文コピー
7. 別日再訪

`npm run metrics` でproduction集計をJSON出力します。自動確認セッションは実利用者として数えません。
