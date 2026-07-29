# Experiment

## User and job

- Target user: 日本語圏でビックリマン、ウエハース、カード、ランダムグッズ等を交換する収集者
- Job to be done: ダブりと希望品を整理し、相手のリストと照合して、双方に成立する交換候補を短時間で共有する
- Current workaround: 旧式掲示板、X検索、画像、メモ、スプレッドシート、長文メッセージで提供・希望を目視照合する

## Hypothesis

番号・名前のリストを二つの視覚的な箱に変換し、共有相手が自分のリストを重ねるだけで双方の候補を表示できれば、掲示文の読み比べより早く交換提案まで進める。

## Method

- Recruitment channel: Tool Shelf、検索流入。掲示板投稿者やSNS利用者への直接連絡は別途明示承認後
- Participants: 作成者10人以上、共有札の閲覧者30人以上
- Duration: 公開から30日
- Comparison: 札作成、共有、相手の照合、相互一致、提案文コピー、別日再利用

## Decision

- Success signal: 共有札20枚、ユニーク作成者10人、照合利用者30人、相互一致10人、提案文コピー5人、別日再利用3人
- Failure signal: 30日で共有札5枚未満、照合利用者10人未満、または相互一致後の提案文コピー0人
- Stop signal: 非表示札が作成数の10%を超える、または連絡先禁止だけでは安全に運用できない
- Deadline: 公開30日後
- Maximum build time: 2日
- Maximum monthly infrastructure cost: 5 USD

## Guardrails

- 住所、氏名、連絡先、配送、決済、写真を扱わない。
- 比較相手の入力はブラウザ外へ送らない。
- 共有札は検索一覧へ掲載しない。
- 成功条件を途中で変更しない。
