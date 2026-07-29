import type { ListItem } from "../worker";
import { product } from "../config/product";
import { Layout } from "./layout";

export type TradeCardView = {
  collectionName: string;
  createdAt: number;
  expiresAt: number;
  giveItems: ListItem[];
  id: string;
  note: string;
  status: "active" | "closed" | "hidden";
  wantItems: ListItem[];
};

const formatDate = (timestamp: number) =>
  new Intl.DateTimeFormat("ja-JP", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Tokyo",
  }).format(new Date(timestamp * 1000));

const errorMessages: Record<string, string> = {
  empty: "わたせる札と、ほしい札を1枚以上ずつ入れてください。",
  invalid: "入力内容を確認してください。連絡先やURLは札に入れられません。",
  items: "札は1行32文字、片側80種類までです。「03 ×2」のようにも書けます。",
  rate: "今日は5枚作成済みです。明日また作れます。",
};

function StickerTray({
  items,
  kind,
  title,
}: {
  items: ListItem[];
  kind: "give" | "want";
  title: string;
}) {
  return (
    <section class={`sticker-tray ${kind}`} data-list={kind}>
      <header>
        <span class="tray-dot" aria-hidden="true"></span>
        <h2>{title}</h2>
        <strong>{items.length}</strong>
      </header>
      <div class="sticker-grid">
        {items.map((item) => (
          <span
            class="sticker"
            data-count={String(item.count)}
            data-item-key={item.key}
            data-item-label={item.label}
          >
            <b>{item.label}</b>
            {item.count > 1 ? <small>×{item.count}</small> : null}
          </span>
        ))}
      </div>
    </section>
  );
}

export function HomePage({
  createMode = false,
  error = "",
}: {
  createMode?: boolean;
  error?: string;
}) {
  const sampleGive: ListItem[] = [
    { count: 2, key: "03", label: "03" },
    { count: 1, key: "07", label: "07" },
    { count: 1, key: "13", label: "13" },
    { count: 1, key: "21", label: "21" },
    { count: 3, key: "s1", label: "S1" },
  ];
  const sampleWant: ListItem[] = [
    { count: 1, key: "08", label: "08" },
    { count: 1, key: "13", label: "13" },
    { count: 1, key: "21", label: "21" },
    { count: 1, key: "31", label: "31" },
    { count: 1, key: "35", label: "35" },
  ];
  return (
    <Layout scripts={["/builder.js"]}>
      <section class={`builder-shell${createMode ? " create-focus" : ""}`} id="product">
        <header class="product-heading">
          <div class="heading-copy">
            <p class="eyebrow">COLLECTION MATCH CARD</p>
            <h1>{product.headline}</h1>
            <p>番号でも名前でも。交換相手へURLを渡せば、互いに合う札だけが光ります。</p>
          </div>
          <div class="overlap-emblem" aria-label="二つのシール箱を重ねる図">
            <span class="emblem-tray left">
              <i>03</i>
              <i>13</i>
              <i>21</i>
            </span>
            <span class="emblem-tray right">
              <i>13</i>
              <i>21</i>
              <i>35</i>
            </span>
            <b>2</b>
          </div>
        </header>

        {errorMessages[error] ? (
          <div class="notice error" role="alert">
            {errorMessages[error]}
          </div>
        ) : null}

        <div class="builder-workspace">
          <form action="/cards" class="builder-panel" method="post">
            <input data-session-field name="session_id" type="hidden" />
            <label class="honeypot" aria-hidden="true">
              ウェブサイト
              <input autocomplete="off" name="website" tabindex={-1} />
            </label>
            <div class="panel-heading">
              <div>
                <p class="panel-kicker">MY TRADE CARD</p>
                <h2>交換札をつくる</h2>
              </div>
              <span>登録不要</span>
            </div>
            <label class="field">
              <span>シリーズ・箱の名前</span>
              <input
                data-preview-title
                maxlength={48}
                minlength={2}
                name="collection_name"
                placeholder="例：浮世絵ビックリマン"
                required
              />
            </label>
            <div class="list-inputs">
              <label class="field give-field">
                <span>
                  <i aria-hidden="true"></i> わたせる
                </span>
                <textarea
                  data-preview-give
                  name="give_items"
                  placeholder={"03 ×2\n07\n13\n21\nS1 ×3"}
                  required
                  rows={7}
                ></textarea>
                <small>改行・読点で区切る</small>
              </label>
              <label class="field want-field">
                <span>
                  <i aria-hidden="true"></i> ほしい
                </span>
                <textarea
                  data-preview-want
                  name="want_items"
                  placeholder={"08\n13\n21\n31\n35"}
                  required
                  rows={7}
                ></textarea>
                <small>「名前 ×2」も使えます</small>
              </label>
            </div>
            <label class="field">
              <span>
                交換条件メモ <small>任意・連絡先は書かない</small>
              </span>
              <input
                maxlength={100}
                name="note"
                placeholder="例：同シリーズ同士、状態確認後に交換"
              />
            </label>
            <fieldset>
              <legend>公開期間</legend>
              <div class="choice-row">
                <label>
                  <input name="expiry_days" type="radio" value="7" />
                  <span>7日</span>
                </label>
                <label>
                  <input checked name="expiry_days" type="radio" value="14" />
                  <span>14日</span>
                </label>
                <label>
                  <input name="expiry_days" type="radio" value="30" />
                  <span>30日</span>
                </label>
              </div>
            </fieldset>
            <button class="button primary" type="submit">
              <span aria-hidden="true">＋</span> 共有札をつくる
            </button>
            <p class="form-boundary">住所、氏名、SNS、配送情報は保存しません。</p>
          </form>

          <section class="preview-panel" aria-label="交換札のプレビュー">
            <div class="panel-heading">
              <div>
                <p class="panel-kicker">OVERLAP PREVIEW</p>
                <h2 data-preview-heading>交換箱の見本</h2>
              </div>
              <span>その場で確認</span>
            </div>
            <div class="tray-stage">
              <StickerTray items={sampleGive} kind="give" title="わたせる" />
              <div class="match-rail" aria-hidden="true">
                <span></span>
                <b>重なる</b>
                <strong data-preview-match>2</strong>
                <span></span>
              </div>
              <StickerTray items={sampleWant} kind="want" title="ほしい" />
            </div>
            <div class="preview-caption">
              <span class="caption-icon" aria-hidden="true">
                ⇄
              </span>
              <div>
                <strong>共有相手のリストと自動で照合</strong>
                <p>互いに渡せる組み合わせだけを表示し、提案文にしてコピーできます。</p>
              </div>
            </div>
          </section>
        </div>
      </section>
    </Layout>
  );
}

export function CardPage({ card }: { card: TradeCardView }) {
  return (
    <Layout
      description={`${card.collectionName}の交換候補を、二つのリストを重ねて確認します。`}
      noIndex
      scripts={["/card.js"]}
      title={`${card.collectionName} | ${product.name}`}
    >
      <article class="card-shell" data-card-id={card.id}>
        <header class="card-heading">
          <div>
            <p class="eyebrow">SHARED TRADE CARD</p>
            <h1>{card.collectionName}</h1>
            {card.note ? <p>{card.note}</p> : <p>二つの箱を重ねて、交換できる札を探します。</p>}
          </div>
          <div class="card-meta">
            <span>公開期限</span>
            <strong>{formatDate(card.expiresAt)}</strong>
          </div>
        </header>

        <div class="owner-trays">
          <StickerTray items={card.giveItems} kind="give" title="この人がわたせる" />
          <div class="card-spine" aria-hidden="true">
            ⇄
          </div>
          <StickerTray items={card.wantItems} kind="want" title="この人がほしい" />
        </div>

        <section class="compare-dock">
          <header>
            <div>
              <p class="panel-kicker">YOUR SIDE</p>
              <h2>あなたの箱を重ねる</h2>
            </div>
            <span>入力内容は送信しません</span>
          </header>
          <div class="compare-inputs">
            <label class="field give-field">
              <span>
                <i aria-hidden="true"></i> あなたがわたせる
              </span>
              <textarea data-visitor-give placeholder={"08\n13\n21"} rows={5}></textarea>
            </label>
            <label class="field want-field">
              <span>
                <i aria-hidden="true"></i> あなたがほしい
              </span>
              <textarea data-visitor-want placeholder={"03\n07\nS1"} rows={5}></textarea>
            </label>
          </div>
          <button class="button overlap-button" data-compare type="button">
            <span class="button-trays" aria-hidden="true">
              <i></i>
              <i></i>
            </span>
            2つの箱を重ねる
          </button>
        </section>

        <section class="match-result" data-match-result hidden>
          <header>
            <span class="match-orbit" aria-hidden="true">
              ⇄
            </span>
            <div>
              <p class="panel-kicker">MATCH FOUND</p>
              <h2 data-result-title>交換候補が見つかりました</h2>
            </div>
            <strong data-match-total>0</strong>
          </header>
          <div class="result-columns">
            <section>
              <span>あなたが受け取れる</span>
              <div class="result-stickers" data-you-receive></div>
            </section>
            <section>
              <span>相手が受け取れる</span>
              <div class="result-stickers" data-owner-receive></div>
            </section>
          </div>
          <div class="result-actions">
            <button class="button primary" data-copy-proposal type="button">
              提案文をコピー
            </button>
            <button class="button secondary" data-share type="button">
              この札を共有
            </button>
          </div>
        </section>

        <div class="card-tools">
          <a class="text-link" data-download href={`/cards/${card.id}/list.csv`}>
            CSVで保存
          </a>
          <button class="text-button" data-report type="button">
            問題を報告
          </button>
        </div>
      </article>
    </Layout>
  );
}

export function ManagePage({ card }: { card: TradeCardView }) {
  return (
    <Layout noIndex scripts={["/manage.js"]} title={`札の管理 | ${product.name}`}>
      <section class="manage-shell" data-card-id={card.id} data-card-status={card.status}>
        <header class="manage-heading">
          <div class="manage-key" aria-hidden="true">
            <i></i>
            <i></i>
            <span>✓</span>
          </div>
          <div>
            <p class="eyebrow">OWNER DESK</p>
            <h1>共有札ができました</h1>
            <p>この画面のURLには管理鍵が入っています。ブックマークしてください。</p>
          </div>
        </header>
        <div class="manage-grid">
          <section class="share-ticket">
            <span>共有するURL</span>
            <strong>{card.collectionName}</strong>
            <code data-share-url>{`${product.url}/cards/${card.id}`}</code>
            <div class="ticket-actions">
              <button class="button primary" data-copy-url type="button">
                URLをコピー
              </button>
              <a class="button secondary" href={`/cards/${card.id}`}>
                公開札を見る
              </a>
            </div>
          </section>
          <section class="manage-controls">
            <div class="status-row">
              <span>現在の状態</span>
              <strong data-status-label>
                {card.status === "active" ? "公開中" : card.status === "closed" ? "終了" : "非表示"}
              </strong>
            </div>
            <p>公開期限は {formatDate(card.expiresAt)}。終了すると共有URLから見えなくなります。</p>
            <div class="control-row">
              <button class="button secondary" data-close type="button">
                募集を終了
              </button>
              <button class="button secondary" data-reopen type="button">
                もう一度公開
              </button>
            </div>
            <button class="danger-button" data-delete type="button">
              札とリストを削除
            </button>
            <p class="manage-message" data-manage-message role="status"></p>
          </section>
        </div>
      </section>
    </Layout>
  );
}

export function GuidePage() {
  return (
    <Layout title={`使い方 | ${product.name}`}>
      <article class="guide-shell">
        <header>
          <p class="eyebrow">HOW TO OVERLAP</p>
          <h1>二つの箱を、三手で重ねる。</h1>
        </header>
        <div class="guide-grid">
          <section>
            <span class="step-number">1</span>
            <div class="mini-tray give">
              <i>03</i>
              <i>13</i>
              <i>21</i>
            </div>
            <h2>ダブりを並べる</h2>
            <p>番号や名前を改行で入力します。複数枚なら「03 ×2」のように書けます。</p>
          </section>
          <section>
            <span class="step-number">2</span>
            <div class="mini-tray want">
              <i>08</i>
              <i>21</i>
              <i>35</i>
            </div>
            <h2>ほしい札を並べる</h2>
            <p>公開期間を選んで共有URLを作ります。札は検索一覧には載りません。</p>
          </section>
          <section>
            <span class="step-number">3</span>
            <div class="mini-match">
              <i>13</i>
              <b>⇄</b>
              <i>21</i>
            </div>
            <h2>相手と重ねる</h2>
            <p>共有相手が自分のリストを入れると、双方が受け取れる候補だけが光ります。</p>
          </section>
        </div>
        <section class="safety-board">
          <h2>交換の約束は、いつもの連絡場所で</h2>
          <p>
            かさね札は候補照合までを担当します。氏名、住所、電話、SNS、配送状況は入力・保存しません。
            状態や発送方法を写真と記録で確認し、未成年者は保護者と進めてください。
          </p>
          <a class="button primary" href="/create">
            交換札をつくる
          </a>
        </section>
      </article>
    </Layout>
  );
}

export function PrivacyPage() {
  return (
    <Layout title={`プライバシー | ${product.name}`}>
      <article class="prose">
        <p class="eyebrow">PRIVACY & SAFETY</p>
        <h1>交換に必要ない情報は、持ちません。</h1>
        <h2>保存するもの</h2>
        <p>
          シリーズ名、条件メモ、わたせる品・ほしい品、公開期限、匿名セッションID、管理鍵のハッシュ、
          利用操作名と日付、通報理由を保存します。
        </p>
        <h2>保存しないもの</h2>
        <p>
          Cookie、氏名、住所、郵便番号、電話番号、メール、SNSアカウント、IPアドレス、
          User-Agent、写真、会話、配送・決済情報は保存しません。比較欄へ入力したリストはブラウザ内だけで照合します。
        </p>
        <h2>削除と保持期間</h2>
        <p>
          作成者は管理URLから即時削除できます。札は7・14・30日の選択期限で閉じ、期限から35日以内に削除します。
          匿名利用指標と通報記録も35日以内に削除します。
        </p>
        <h2>安全のための制限</h2>
        <p>
          連絡先、URL、成人向け表現を札へ入力できません。3つの異なる匿名セッションから通報された札は自動で非表示になります。
          交換契約、本人確認、支払い、発送、補償は提供しません。
        </p>
      </article>
    </Layout>
  );
}

export function NotFoundPage({ expired = false }: { expired?: boolean }) {
  return (
    <Layout noIndex title={`札が見つかりません | ${product.name}`}>
      <section class="empty-shell">
        <div class="empty-tray" aria-hidden="true">
          <i></i>
          <i></i>
          <i></i>
        </div>
        <p class="eyebrow">EMPTY TRAY</p>
        <h1>{expired ? "この札は、交換箱から外れました。" : "この札は見つかりません。"}</h1>
        <p>公開期限を過ぎたか、作成者が終了・削除した可能性があります。</p>
        <a class="button primary" href="/create">
          新しい札をつくる
        </a>
      </section>
    </Layout>
  );
}
