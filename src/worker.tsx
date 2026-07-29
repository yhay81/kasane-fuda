import { Hono } from "hono";
import { requestId } from "hono/request-id";

import { securityHeaders } from "./middleware/security";
import {
  CardPage,
  GuidePage,
  HomePage,
  ManagePage,
  NotFoundPage,
  PrivacyPage,
  type TradeCardView,
} from "./ui/pages";

export type Bindings = {
  ASSETS: Fetcher;
  DB: D1Database;
};

export type ListItem = {
  count: number;
  key: string;
  label: string;
};

export type CardRow = {
  collection_name: string;
  created_at: number;
  creator_session_id: string;
  expires_at: number;
  give_items_json: string;
  id: string;
  note: string;
  owner_token_hash: string;
  status: "active" | "closed" | "hidden";
  want_items_json: string;
};

const app = new Hono<{ Bindings: Bindings }>();
const sessionPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const cardIdPattern = /^[0-9a-f]{32}$/;
const ownerTokenPattern = /^[0-9a-f]{64}$/;
const metricNames = new Set([
  "visited",
  "card_created",
  "card_viewed",
  "compare_completed",
  "mutual_match_found",
  "proposal_copied",
  "card_shared",
  "list_downloaded",
  "returned",
]);
const blockedText =
  /(?:https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?81|0)\d{1,4}[-ー‐–—\s]?\d{1,4}[-ー‐–—\s]?\d{3,4}|(?:LINE|ライン|Discord|ディスコード|住所|郵便番号|電話番号|連絡先|DM|R18|成人向け|アダルト)|@[a-z0-9_]{2,})/iu;

app.use("*", requestId());
app.use("*", securityHeaders);

const unixNow = () => Math.floor(Date.now() / 1000);

const bytesToHex = (bytes: Uint8Array) =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

const randomHex = (bytes: number) => {
  const value = new Uint8Array(bytes);
  crypto.getRandomValues(value);
  return bytesToHex(value);
};

const sha256 = async (value: string) =>
  bytesToHex(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))),
  );

const constantTimeEqual = (left: string, right: string) => {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
};

const normalizedKey = (value: string) =>
  value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("ja");

export const parseItems = (value: string): ListItem[] => {
  const items = new Map<string, ListItem>();
  const parts = value
    .split(/[\n,、]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length > 80) throw new Error("too_many_items");

  for (const part of parts) {
    if (part.length > 32 || blockedText.test(part)) throw new Error("invalid_item");
    const match = part.match(/^(.*?)(?:\s*(?:x|×)\s*(\d{1,2}))?$/iu);
    const label = (match?.[1] ?? "").trim();
    const count = Math.min(9, Number(match?.[2] ?? "1"));
    const key = normalizedKey(label);
    if (!label || key.length > 32 || !Number.isInteger(count) || count < 1) {
      throw new Error("invalid_item");
    }
    const existing = items.get(key);
    if (existing) {
      existing.count = Math.min(9, existing.count + count);
    } else {
      items.set(key, { count, key, label });
    }
  }

  return [...items.values()];
};

const decodeItems = (value: string) => {
  try {
    const parsed = JSON.parse(value) as ListItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const toView = (row: CardRow): TradeCardView => ({
  collectionName: row.collection_name,
  createdAt: row.created_at,
  expiresAt: row.expires_at,
  giveItems: decodeItems(row.give_items_json),
  id: row.id,
  note: row.note,
  status: row.status,
  wantItems: decodeItems(row.want_items_json),
});

const isSameOriginMutation = (request: Request) =>
  request.headers.get("sec-fetch-site") === "same-origin";

const loadCard = async (db: D1Database, id: string) =>
  db.prepare("SELECT * FROM trade_cards WHERE id = ? LIMIT 1").bind(id).first<CardRow>();

const recordMetric = async (db: D1Database, sessionId: string, name: string, cardId = "") => {
  if (!sessionPattern.test(sessionId) || !metricNames.has(name)) return;
  await db
    .prepare(
      "INSERT INTO product_events (session_id, name, card_id, occurred_on, created_at) VALUES (?, ?, ?, date('now'), unixepoch())",
    )
    .bind(sessionId.toLowerCase(), name, cardId)
    .run();
};

const noStore = async (response: Response | Promise<Response>) => {
  const resolved = await response;
  resolved.headers.set("Cache-Control", "no-store");
  resolved.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return resolved;
};

const formError = (code: string) => `/create?error=${encodeURIComponent(code)}`;
const bodyText = (body: Record<string, unknown>, name: string) => {
  const value = body[name];
  return typeof value === "string" ? value : "";
};

app.get("/", (c) => c.html(<HomePage />));
app.get("/create", (c) => c.html(<HomePage createMode error={c.req.query("error") ?? ""} />));
app.get("/guide", (c) => c.html(<GuidePage />));
app.get("/privacy", (c) => c.html(<PrivacyPage />));

app.post("/cards", async (c) => {
  if (!isSameOriginMutation(c.req.raw)) return c.json({ error: "forbidden" }, 403);
  const contentType = c.req.header("content-type") ?? "";
  if (!contentType.includes("application/x-www-form-urlencoded")) {
    return c.json({ error: "unsupported_media_type" }, 415);
  }
  const contentLength = Number(c.req.header("content-length") ?? "0");
  if (contentLength > 50_000) return c.json({ error: "payload_too_large" }, 413);

  const body = await c.req.parseBody();
  const sessionId = bodyText(body, "session_id").trim().toLowerCase();
  const collectionName = bodyText(body, "collection_name").normalize("NFKC").trim();
  const note = bodyText(body, "note").normalize("NFKC").trim();
  const website = bodyText(body, "website").trim();
  const expiryDays = Number(bodyText(body, "expiry_days") || "14");

  if (
    website ||
    !sessionPattern.test(sessionId) ||
    collectionName.length < 2 ||
    collectionName.length > 48 ||
    note.length > 100 ||
    blockedText.test(collectionName) ||
    (note && blockedText.test(note)) ||
    ![7, 14, 30].includes(expiryDays)
  ) {
    return c.redirect(formError("invalid"), 303);
  }

  let giveItems: ListItem[];
  let wantItems: ListItem[];
  try {
    giveItems = parseItems(bodyText(body, "give_items"));
    wantItems = parseItems(bodyText(body, "want_items"));
  } catch {
    return c.redirect(formError("items"), 303);
  }
  if (giveItems.length === 0 || wantItems.length === 0) {
    return c.redirect(formError("empty"), 303);
  }

  const daily = await c.env.DB.prepare(
    "SELECT COUNT(*) AS count FROM trade_cards WHERE creator_session_id = ? AND created_at >= unixepoch('now', 'start of day')",
  )
    .bind(sessionId)
    .first<{ count: number }>();
  if ((daily?.count ?? 0) >= 5) return c.redirect(formError("rate"), 303);

  const id = randomHex(16);
  const ownerToken = randomHex(32);
  const tokenHash = await sha256(ownerToken);
  const now = unixNow();
  const expiresAt = now + expiryDays * 86_400;

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO trade_cards (
          id, owner_token_hash, creator_session_id, collection_name, note,
          give_items_json, want_items_json, status, expires_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).bind(
      id,
      tokenHash,
      sessionId,
      collectionName,
      note,
      JSON.stringify(giveItems),
      JSON.stringify(wantItems),
      expiresAt,
      now,
      now,
    ),
    c.env.DB.prepare(
      "INSERT INTO product_events (session_id, name, card_id, occurred_on, created_at) VALUES (?, 'card_created', ?, date('now'), ?)",
    ).bind(sessionId, id, now),
  ]);

  return c.redirect(`/manage/${id}#${ownerToken}`, 303);
});

app.get("/cards/:id", async (c) => {
  const id = c.req.param("id");
  if (!cardIdPattern.test(id)) return noStore(c.html(<NotFoundPage />, 404));
  const row = await loadCard(c.env.DB, id);
  if (!row || row.status !== "active" || row.expires_at <= unixNow()) {
    return noStore(c.html(<NotFoundPage expired />, 404));
  }
  return noStore(c.html(<CardPage card={toView(row)} />));
});

app.get("/cards/:id/list.csv", async (c) => {
  const id = c.req.param("id");
  if (!cardIdPattern.test(id)) return c.json({ error: "not_found" }, 404);
  const row = await loadCard(c.env.DB, id);
  if (!row || row.status !== "active" || row.expires_at <= unixNow()) {
    return c.json({ error: "not_found" }, 404);
  }
  const escapeCsv = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const lines = ["kind,item,count"];
  for (const item of decodeItems(row.give_items_json)) {
    lines.push(`give,${escapeCsv(item.label)},${item.count}`);
  }
  for (const item of decodeItems(row.want_items_json)) {
    lines.push(`want,${escapeCsv(item.label)},${item.count}`);
  }
  const body = `\uFEFF${lines.join("\r\n")}\r\n`;
  return new Response(body, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="kasane-fuda-${id.slice(0, 8)}.csv"`,
      "Content-Type": "text/csv; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  });
});

app.get("/manage/:id", async (c) => {
  const id = c.req.param("id");
  if (!cardIdPattern.test(id)) return noStore(c.html(<NotFoundPage />, 404));
  const row = await loadCard(c.env.DB, id);
  if (!row) return noStore(c.html(<NotFoundPage expired />, 404));
  return noStore(c.html(<ManagePage card={toView(row)} />));
});

app.post("/api/events", async (c) => {
  if (!isSameOriginMutation(c.req.raw)) return c.json({ error: "forbidden" }, 403);
  if (!(c.req.header("content-type") ?? "").includes("application/json")) {
    return c.json({ error: "unsupported_media_type" }, 415);
  }
  const body = await c.req.json<{ cardId?: string; name?: string; sessionId?: string }>();
  const name = String(body.name ?? "");
  const sessionId = String(body.sessionId ?? "");
  const cardId = String(body.cardId ?? "");
  if (
    !metricNames.has(name) ||
    !sessionPattern.test(sessionId) ||
    (cardId && !cardIdPattern.test(cardId))
  ) {
    return c.json({ error: "invalid_event" }, 400);
  }
  await recordMetric(c.env.DB, sessionId, name, cardId);
  return new Response(null, { status: 204 });
});

app.post("/api/cards/:id/report", async (c) => {
  if (!isSameOriginMutation(c.req.raw)) return c.json({ error: "forbidden" }, 403);
  const id = c.req.param("id");
  if (!cardIdPattern.test(id)) return c.json({ error: "not_found" }, 404);
  const body = await c.req.json<{ reason?: string; sessionId?: string }>();
  const sessionId = String(body.sessionId ?? "");
  const reason = String(body.reason ?? "");
  if (!sessionPattern.test(sessionId) || !["contact", "unsafe", "spam"].includes(reason)) {
    return c.json({ error: "invalid_report" }, 400);
  }
  const row = await loadCard(c.env.DB, id);
  if (!row || row.status !== "active") return c.json({ error: "not_found" }, 404);

  await c.env.DB.prepare(
    "INSERT OR IGNORE INTO reports (card_id, reporter_session_id, reason, created_at) VALUES (?, ?, ?, unixepoch())",
  )
    .bind(id, sessionId.toLowerCase(), reason)
    .run();
  const result = await c.env.DB.prepare("SELECT COUNT(*) AS count FROM reports WHERE card_id = ?")
    .bind(id)
    .first<{ count: number }>();
  const hidden = (result?.count ?? 0) >= 3;
  if (hidden) {
    await c.env.DB.prepare(
      "UPDATE trade_cards SET status = 'hidden', updated_at = unixepoch() WHERE id = ?",
    )
      .bind(id)
      .run();
  }
  return c.json({ hidden });
});

app.post("/api/cards/:id/status", async (c) => {
  if (!isSameOriginMutation(c.req.raw)) return c.json({ error: "forbidden" }, 403);
  const id = c.req.param("id");
  const token = c.req.header("x-owner-token") ?? "";
  if (!cardIdPattern.test(id) || !ownerTokenPattern.test(token)) {
    return c.json({ error: "forbidden" }, 403);
  }
  const row = await loadCard(c.env.DB, id);
  if (!row || !constantTimeEqual(await sha256(token), row.owner_token_hash)) {
    return c.json({ error: "forbidden" }, 403);
  }
  const body = await c.req.json<{ status?: string }>();
  if (!["active", "closed"].includes(String(body.status))) {
    return c.json({ error: "invalid_status" }, 400);
  }
  if (body.status === "active" && row.expires_at <= unixNow()) {
    return c.json({ error: "expired" }, 409);
  }
  await c.env.DB.prepare("UPDATE trade_cards SET status = ?, updated_at = unixepoch() WHERE id = ?")
    .bind(body.status, id)
    .run();
  return c.json({ status: body.status });
});

app.delete("/api/cards/:id", async (c) => {
  if (!isSameOriginMutation(c.req.raw)) return c.json({ error: "forbidden" }, 403);
  const id = c.req.param("id");
  const token = c.req.header("x-owner-token") ?? "";
  if (!cardIdPattern.test(id) || !ownerTokenPattern.test(token)) {
    return c.json({ error: "forbidden" }, 403);
  }
  const row = await loadCard(c.env.DB, id);
  if (!row || !constantTimeEqual(await sha256(token), row.owner_token_hash)) {
    return c.json({ error: "forbidden" }, 403);
  }
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM reports WHERE card_id = ?").bind(id),
    c.env.DB.prepare("DELETE FROM trade_cards WHERE id = ?").bind(id),
  ]);
  return new Response(null, { status: 204 });
});

app.get("/healthz", (c) =>
  c.json({
    healthy: true,
    service: "kasane-fuda",
    time: new Date().toISOString(),
  }),
);

app.notFound((c) => {
  if (c.req.path.startsWith("/api/")) {
    return c.json({ error: "not_found", requestId: c.get("requestId") }, 404);
  }
  return noStore(c.html(<NotFoundPage />, 404));
});

app.onError((error, c) => {
  console.error(
    JSON.stringify({
      event: "request_failed",
      message: error.message,
      requestId: c.get("requestId"),
    }),
  );
  return c.json({ error: "internal_error", requestId: c.get("requestId") }, 500);
});

const scheduled: ExportedHandlerScheduledHandler<Bindings> = async (_controller, env) => {
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE trade_cards SET status = 'closed', updated_at = unixepoch() WHERE status = 'active' AND expires_at <= unixepoch()",
    ),
    env.DB.prepare("DELETE FROM reports WHERE created_at < unixepoch('now', '-35 days')"),
    env.DB.prepare("DELETE FROM product_events WHERE created_at < unixepoch('now', '-35 days')"),
    env.DB.prepare(
      "DELETE FROM trade_cards WHERE expires_at < unixepoch('now', '-35 days') OR (status = 'hidden' AND updated_at < unixepoch('now', '-35 days'))",
    ),
  ]);
};

export { app };
export default { fetch: app.fetch, scheduled };
