// Browser-only records. Commit the previous snapshot only after a successful write.
export const get = (id) => document.getElementById(id);
export const safe = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function ledger(name, initial, render) {
  let previous,
    data = initial;
  try {
    data = JSON.parse(localStorage.getItem(name)) ?? initial;
  } catch {
    get("note").textContent = "Could not load saved data.";
  }
  function save(next) {
    try {
      localStorage.setItem(name, JSON.stringify(next));
    } catch {
      get("note").textContent =
        "Storage unavailable. Your change could not be saved.";
      return false;
    }
    previous = data;
    data = next;
    get("undo").disabled = false;
    get("note").textContent = "Saved on this device.";
    render(data);
    return true;
  }
  get("undo").onclick = () => {
    if (save(previous)) {
      previous = undefined;
      get("undo").disabled = true;
      get("edit").close();
    }
  };
  get("print").onclick = () => window.print();
  get("cancel").onclick = () => get("edit").close();
  get("privacy").onclick = () => get("info").showModal();
  if ("serviceWorker" in navigator)
    navigator.serviceWorker
      .register("./sw.js")
      .catch(() => (get("note").textContent = "Offline mode unavailable."));
  return { read: () => data, save };
}
export function download(name, rows) {
  // Quote every cell and neutralise spreadsheet formulas in user-entered labels.
  const csv = rows
    .map((row) =>
      row
        .map(
          (cell) =>
            '"' +
            String(cell)
              .replace(/^([\s]*[=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
