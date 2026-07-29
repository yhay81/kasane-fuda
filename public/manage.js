(() => {
  const shell = document.querySelector("[data-card-id]");
  if (!shell) return;
  const cardId = shell.dataset.cardId || "";
  const token = location.hash.slice(1);
  const message = document.querySelector("[data-manage-message]");
  const statusLabel = document.querySelector("[data-status-label]");

  const setMessage = (text, error = false) => {
    message.textContent = text;
    message.classList.toggle("error", error);
  };

  if (!/^[0-9a-f]{64}$/i.test(token)) {
    setMessage("管理鍵がURLにありません。作成時の管理URLを開いてください。", true);
    for (const button of document.querySelectorAll("[data-close], [data-reopen], [data-delete]")) {
      button.disabled = true;
    }
  }

  document.querySelector("[data-copy-url]")?.addEventListener("click", async (event) => {
    const value = document.querySelector("[data-share-url]")?.textContent || "";
    await navigator.clipboard.writeText(value);
    event.currentTarget.textContent = "コピーしました";
    window.kasaneFuda?.track("card_shared", cardId);
  });

  const changeStatus = async (status) => {
    const response = await fetch(`/api/cards/${cardId}/status`, {
      body: JSON.stringify({ status }),
      headers: { "content-type": "application/json", "x-owner-token": token },
      method: "POST",
    });
    if (!response.ok) {
      setMessage("状態を変更できませんでした。公開期限を確認してください。", true);
      return;
    }
    statusLabel.textContent = status === "active" ? "公開中" : "終了";
    setMessage(status === "active" ? "共有札をもう一度公開しました。" : "共有札を終了しました。");
  };

  document.querySelector("[data-close]")?.addEventListener("click", () => changeStatus("closed"));
  document.querySelector("[data-reopen]")?.addEventListener("click", () => changeStatus("active"));

  document.querySelector("[data-delete]")?.addEventListener("click", async () => {
    if (!confirm("この札とリストを完全に削除します。元に戻せません。よろしいですか？")) return;
    const response = await fetch(`/api/cards/${cardId}`, {
      headers: { "x-owner-token": token },
      method: "DELETE",
    });
    if (!response.ok) {
      setMessage("削除できませんでした。管理URLを確認してください。", true);
      return;
    }
    location.assign("/?deleted=1");
  });
})();
