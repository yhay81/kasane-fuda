(() => {
  const shell = document.querySelector("[data-card-id]");
  const compareButton = document.querySelector("[data-compare]");
  const result = document.querySelector("[data-match-result]");
  if (!shell || !compareButton || !result) return;

  const cardId = shell.dataset.cardId || "";
  const tracker = () => window.kasaneFuda;
  tracker()?.track("card_viewed", cardId);

  const readOwner = (kind) =>
    [...document.querySelectorAll(`[data-list="${kind}"] [data-item-key]`)].map((node) => ({
      count: Number(node.dataset.count || "1"),
      key: node.dataset.itemKey,
      label: node.dataset.itemLabel,
    }));

  const parse = (value) => {
    const items = new Map();
    for (const raw of value.split(/[\n,、]+/)) {
      const match = raw.trim().match(/^(.*?)(?:\s*(?:x|×)\s*(\d{1,2}))?$/iu);
      const label = (match?.[1] || "").trim();
      const key = label.normalize("NFKC").toLocaleLowerCase("ja");
      if (!label || !key) continue;
      const count = Math.min(9, Number(match?.[2] || "1"));
      const current = items.get(key);
      if (current) current.count = Math.min(9, current.count + count);
      else items.set(key, { count, key, label });
    }
    return [...items.values()];
  };

  const ownerGive = readOwner("give");
  const ownerWant = readOwner("want");
  let currentYouReceive = [];
  let currentOwnerReceive = [];

  const renderStickers = (container, items) => {
    container.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("span");
      empty.className = "result-empty";
      empty.textContent = "一致なし";
      container.append(empty);
      return;
    }
    for (const item of items) {
      const sticker = document.createElement("span");
      sticker.className = "sticker match";
      const label = document.createElement("b");
      label.textContent = item.label;
      sticker.append(label);
      if (item.count > 1) {
        const count = document.createElement("small");
        count.textContent = `×${item.count}`;
        sticker.append(count);
      }
      container.append(sticker);
    }
  };

  compareButton.addEventListener("click", () => {
    const visitorGive = parse(document.querySelector("[data-visitor-give]")?.value || "");
    const visitorWant = parse(document.querySelector("[data-visitor-want]")?.value || "");
    const visitorGiveMap = new Map(visitorGive.map((item) => [item.key, item]));
    const visitorWantMap = new Map(visitorWant.map((item) => [item.key, item]));

    currentYouReceive = ownerGive
      .filter((item) => visitorWantMap.has(item.key))
      .map((item) => ({
        ...item,
        count: Math.min(item.count, visitorWantMap.get(item.key).count),
      }));
    currentOwnerReceive = ownerWant
      .filter((item) => visitorGiveMap.has(item.key))
      .map((item) => ({
        ...item,
        count: Math.min(item.count, visitorGiveMap.get(item.key).count),
      }));

    renderStickers(document.querySelector("[data-you-receive]"), currentYouReceive);
    renderStickers(document.querySelector("[data-owner-receive]"), currentOwnerReceive);
    const total = currentYouReceive.length + currentOwnerReceive.length;
    document.querySelector("[data-match-total]").textContent = String(total);
    document.querySelector("[data-result-title]").textContent =
      currentYouReceive.length && currentOwnerReceive.length
        ? "交換候補が見つかりました"
        : total
          ? "片側の候補が見つかりました"
          : "今回は重なりませんでした";
    result.hidden = false;
    result.scrollIntoView({ behavior: "smooth", block: "center" });
    tracker()?.track("compare_completed", cardId);
    if (currentYouReceive.length && currentOwnerReceive.length) {
      tracker()?.track("mutual_match_found", cardId);
    }
  });

  document.querySelector("[data-copy-proposal]")?.addEventListener("click", async (event) => {
    const collection = document.querySelector(".card-heading h1")?.textContent || "交換札";
    const labels = (items) =>
      items.map((item) => `${item.label}${item.count > 1 ? ` ×${item.count}` : ""}`).join("、") ||
      "なし";
    const text = [
      `「${collection}」の交換候補です。`,
      `私が受け取りたい：${labels(currentYouReceive)}`,
      `あなたに渡せる：${labels(currentOwnerReceive)}`,
      location.href,
    ].join("\n");
    await navigator.clipboard.writeText(text);
    event.currentTarget.textContent = "コピーしました";
    tracker()?.track("proposal_copied", cardId);
  });

  document.querySelector("[data-share]")?.addEventListener("click", async (event) => {
    if (navigator.share) {
      await navigator.share({ title: document.title, url: location.href });
    } else {
      await navigator.clipboard.writeText(location.href);
      event.currentTarget.textContent = "URLをコピーしました";
    }
    tracker()?.track("card_shared", cardId);
  });

  document.querySelector("[data-download]")?.addEventListener("click", () => {
    tracker()?.track("list_downloaded", cardId);
  });

  document.querySelector("[data-report]")?.addEventListener("click", async (event) => {
    if (!confirm("連絡先・危険な内容・迷惑投稿として報告しますか？")) return;
    const response = await fetch(`/api/cards/${cardId}/report`, {
      body: JSON.stringify({ reason: "unsafe", sessionId: tracker()?.sessionId }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });
    event.currentTarget.textContent = response.ok ? "報告しました" : "報告できませんでした";
    event.currentTarget.disabled = true;
  });
})();
