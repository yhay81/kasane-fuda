import { beforeEach, describe, expect, it, vi } from "vitest";

import { app, type Bindings, type CardRow, parseItems } from "../src/worker";

const sessionId = "7c0dbe70-8c47-4fc0-aa62-52427133c612";
const cardId = "a".repeat(32);
const ownerToken = "1".repeat(64);

type State = {
  card?: CardRow | null;
  dailyCount?: number;
  reportCount?: number;
};

const hash = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

const defaultCard = async (
  status: "active" | "closed" | "hidden" = "active",
): Promise<CardRow> => ({
  collection_name: "浮世絵ビックリマン",
  created_at: Math.floor(Date.now() / 1000),
  creator_session_id: sessionId,
  expires_at: Math.floor(Date.now() / 1000) + 14 * 86_400,
  give_items_json: JSON.stringify([
    { count: 2, key: "03", label: "03" },
    { count: 1, key: "13", label: "13" },
  ]),
  id: cardId,
  note: "同シリーズ同士で交換",
  owner_token_hash: await hash(ownerToken),
  status,
  want_items_json: JSON.stringify([
    { count: 1, key: "08", label: "08" },
    { count: 1, key: "21", label: "21" },
  ]),
});

const makeBindings = (state: State = {}) => {
  const calls: Array<{ arguments: unknown[]; sql: string }> = [];
  const batch = vi.fn(() => Promise.resolve([]));
  const prepare = vi.fn((sql: string) => {
    const call = { arguments: [] as unknown[], sql };
    calls.push(call);
    const statement = {
      all: vi.fn(async () => ({ results: [] })),
      bind: vi.fn((...arguments_: unknown[]) => {
        call.arguments = arguments_;
        return statement;
      }),
      first: vi.fn(async () => {
        if (sql.includes("COUNT(*) AS count FROM trade_cards")) {
          return { count: state.dailyCount ?? 0 };
        }
        if (sql.includes("COUNT(*) AS count FROM reports")) {
          return { count: state.reportCount ?? 1 };
        }
        if (sql.includes("SELECT * FROM trade_cards")) return state.card ?? null;
        return null;
      }),
      run: vi.fn(() => Promise.resolve({ success: true })),
    };
    return statement;
  });
  return {
    batch,
    bindings: {
      ASSETS: { fetch: () => Promise.resolve(new Response("not used")) },
      DB: { batch, prepare },
    } as unknown as Bindings,
    calls,
  };
};

const formHeaders = {
  "content-type": "application/x-www-form-urlencoded",
  "sec-fetch-site": "same-origin",
};

const validForm = () =>
  new URLSearchParams({
    collection_name: "浮世絵ビックリマン",
    expiry_days: "14",
    give_items: "03 ×2\n07\n13",
    note: "同シリーズ同士で交換",
    session_id: sessionId,
    want_items: "08\n21\n35",
    website: "",
  }).toString();

describe("かさね札 worker", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("renders the visual two-tray product surface without meta experiment copy", async () => {
    const response = await app.request("/", undefined, makeBindings().bindings);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(html).toContain('lang="ja"');
    expect(html).toContain('class="overlap-emblem"');
    expect(html).toContain('class="tray-stage"');
    expect(html).toContain("ダブりとほしいを、重ねれば見つかる。");
    expect(html).not.toContain("data-template-surface");
    expect(html).not.toContain('class="hero"');
    expect(html).not.toContain("成功条件");
  });

  it("normalizes counts and duplicates while rejecting contacts", () => {
    expect(parseItems("No.03 ×2\n no.03\nS1")).toEqual([
      { count: 3, key: "no.03", label: "No.03" },
      { count: 1, key: "s1", label: "S1" },
    ]);
    expect(() => parseItems("連絡は @trade_owner")).toThrow("invalid_item");
    expect(() => parseItems("https://example.com/item")).toThrow("invalid_item");
  });

  it("creates a private expiring card and returns a fragment owner key", async () => {
    const { batch, bindings, calls } = makeBindings();
    const response = await app.request(
      "/cards",
      { body: validForm(), headers: formHeaders, method: "POST" },
      bindings,
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toMatch(/^\/manage\/[0-9a-f]{32}#[0-9a-f]{64}$/);
    expect(batch).toHaveBeenCalledTimes(1);
    const insert = calls.find((call) => call.sql.includes("INSERT INTO trade_cards"));
    expect(insert?.arguments).toContain("浮世絵ビックリマン");
    expect(insert?.arguments).toContain(sessionId);
    expect(JSON.stringify(insert?.arguments)).not.toContain(ownerToken);
  });

  it("rejects contact data, empty lists, bots, cross-site posts, and daily excess", async () => {
    const invalidBodies = [
      new URLSearchParams({
        ...Object.fromEntries(new URLSearchParams(validForm())),
        note: "@owner",
      }),
      new URLSearchParams({
        ...Object.fromEntries(new URLSearchParams(validForm())),
        give_items: "",
      }),
      new URLSearchParams({
        ...Object.fromEntries(new URLSearchParams(validForm())),
        website: "bot",
      }),
    ];
    for (const body of invalidBodies) {
      const response = await app.request(
        "/cards",
        { body: body.toString(), headers: formHeaders, method: "POST" },
        makeBindings().bindings,
      );
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toContain("error=");
    }

    const crossSite = await app.request(
      "/cards",
      {
        body: validForm(),
        headers: { ...formHeaders, "sec-fetch-site": "cross-site" },
        method: "POST",
      },
      makeBindings().bindings,
    );
    expect(crossSite.status).toBe(403);

    const limited = await app.request(
      "/cards",
      { body: validForm(), headers: formHeaders, method: "POST" },
      makeBindings({ dailyCount: 5 }).bindings,
    );
    expect(limited.status).toBe(303);
    expect(limited.headers.get("location")).toContain("rate");
  });

  it("renders an active shared card with client-only compare inputs and noindex", async () => {
    const card = await defaultCard();
    const response = await app.request(
      `/cards/${cardId}`,
      undefined,
      makeBindings({ card }).bindings,
    );
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    expect(html).toContain("浮世絵ビックリマン");
    expect(html).toContain("この人がわたせる");
    expect(html).toContain("あなたの箱を重ねる");
    expect(html).toContain('src="/card.js"');
    expect(html).not.toContain(ownerToken);
  });

  it("does not expose closed or expired cards", async () => {
    const closed = await defaultCard("closed");
    const expired = { ...(await defaultCard()), expires_at: Math.floor(Date.now() / 1000) - 1 };
    for (const card of [closed, expired]) {
      const response = await app.request(
        `/cards/${cardId}`,
        undefined,
        makeBindings({ card }).bindings,
      );
      expect(response.status).toBe(404);
      expect(await response.text()).toContain("交換箱から外れました");
    }
  });

  it("exports only the public give and want lists as CSV", async () => {
    const card = await defaultCard();
    const response = await app.request(
      `/cards/${cardId}/list.csv`,
      undefined,
      makeBindings({ card }).bindings,
    );
    const csv = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(csv).toContain('give,"03",2');
    expect(csv).toContain('want,"21",1');
    expect(csv).not.toContain(sessionId);
  });

  it("accepts owner status changes and deletion only with the fragment key", async () => {
    const card = await defaultCard();
    const valid = makeBindings({ card });
    const close = await app.request(
      `/api/cards/${cardId}/status`,
      {
        body: JSON.stringify({ status: "closed" }),
        headers: {
          "content-type": "application/json",
          "sec-fetch-site": "same-origin",
          "x-owner-token": ownerToken,
        },
        method: "POST",
      },
      valid.bindings,
    );
    expect(close.status).toBe(200);
    expect(
      valid.calls.some(
        (call) =>
          call.sql.includes("UPDATE trade_cards SET status") && call.arguments[0] === "closed",
      ),
    ).toBe(true);

    const invalid = await app.request(
      `/api/cards/${cardId}`,
      {
        headers: { "sec-fetch-site": "same-origin", "x-owner-token": "2".repeat(64) },
        method: "DELETE",
      },
      makeBindings({ card }).bindings,
    );
    expect(invalid.status).toBe(403);

    const deletion = makeBindings({ card });
    const removed = await app.request(
      `/api/cards/${cardId}`,
      {
        headers: { "sec-fetch-site": "same-origin", "x-owner-token": ownerToken },
        method: "DELETE",
      },
      deletion.bindings,
    );
    expect(removed.status).toBe(204);
    expect(deletion.batch).toHaveBeenCalledTimes(1);
  });

  it("hides a card after three distinct anonymous reports", async () => {
    const card = await defaultCard();
    const { bindings, calls } = makeBindings({ card, reportCount: 3 });
    const response = await app.request(
      `/api/cards/${cardId}/report`,
      {
        body: JSON.stringify({ reason: "unsafe", sessionId }),
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        method: "POST",
      },
      bindings,
    );
    const body = await response.json<{ hidden: boolean }>();

    expect(response.status).toBe(200);
    expect(body.hidden).toBe(true);
    expect(calls.some((call) => call.sql.includes("status = 'hidden'"))).toBe(true);
  });

  it("documents the actual private compare and deletion boundaries", async () => {
    const response = await app.request("/privacy", undefined, makeBindings().bindings);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("比較欄へ入力したリストはブラウザ内だけ");
    expect(html).toContain("Cookie、氏名、住所");
    expect(html).toContain("期限から35日以内");
    expect(html).toContain("3つの異なる匿名セッション");
  });

  it("serves HTML for missing pages, JSON for missing API routes, and a safe health response", async () => {
    const bindings = makeBindings().bindings;
    const page = await app.request("/missing", undefined, bindings);
    const api = await app.request("/api/missing", undefined, bindings);
    const health = await app.request("/healthz", undefined, bindings);

    expect(page.status).toBe(404);
    expect(await page.text()).toContain("この札は見つかりません");
    expect(api.status).toBe(404);
    expect(await api.json()).toEqual(expect.objectContaining({ error: "not_found" }));
    expect(await health.json()).toEqual(
      expect.objectContaining({ healthy: true, service: "kasane-fuda" }),
    );
  });
});
