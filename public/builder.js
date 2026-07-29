(() => {
  const title = document.querySelector("[data-preview-title]");
  const give = document.querySelector("[data-preview-give]");
  const want = document.querySelector("[data-preview-want]");
  const heading = document.querySelector("[data-preview-heading]");
  const match = document.querySelector("[data-preview-match]");
  const giveGrid = document.querySelector('[data-list="give"] .sticker-grid');
  const wantGrid = document.querySelector('[data-list="want"] .sticker-grid');
  if (!title || !give || !want || !heading || !match || !giveGrid || !wantGrid) return;

  const parse = (value) => {
    const values = [];
    const seen = new Set();
    for (const raw of value.split(/[\n,、]+/)) {
      const label = raw.replace(/\s*(?:x|×)\s*\d{1,2}\s*$/iu, "").trim();
      const key = label.normalize("NFKC").toLocaleLowerCase("ja");
      if (label && !seen.has(key)) {
        seen.add(key);
        values.push({ key, label });
      }
    }
    return values.slice(0, 12);
  };

  const render = (grid, items) => {
    grid.replaceChildren();
    for (const item of items) {
      const sticker = document.createElement("span");
      sticker.className = "sticker";
      const label = document.createElement("b");
      label.textContent = item.label;
      sticker.append(label);
      grid.append(sticker);
    }
  };

  const update = () => {
    const giveItems = parse(give.value);
    const wantItems = parse(want.value);
    heading.textContent = title.value.trim() || "交換箱の見本";
    if (giveItems.length) render(giveGrid, giveItems);
    if (wantItems.length) render(wantGrid, wantItems);
    if (giveItems.length || wantItems.length) {
      const wantKeys = new Set(wantItems.map((item) => item.key));
      match.textContent = String(giveItems.filter((item) => wantKeys.has(item.key)).length);
    }
  };

  for (const input of [title, give, want]) input.addEventListener("input", update);
})();
