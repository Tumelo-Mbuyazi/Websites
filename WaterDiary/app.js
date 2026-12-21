import { get, ledger, download, safe } from "../shared/js/ledger.js";
import { minutes } from "./timeline.js";
const book = ledger("water-diary-v1", [], render);
const field = (time) => new Date(time + 7200000).toISOString().slice(0, 16);
const stamp = (time) => (time ? field(time).replace("T", " ") : "Ongoing");
const parse = (value) => (value ? Date.parse(value + ":00+02:00") : null);
function render(records) {
  const now = Date.now(),
    total = minutes(records, now);
  get("duration").textContent =
    Math.floor(total / 60) + "h " + (total % 60) + "m without water";
  const sorted = records
    .map((r, id) => ({ ...r, id }))
    .sort((a, b) => b.start - a.start);
  get("records").innerHTML =
    sorted
      .map(
        (r) =>
          `<article><div class="row"><h3>${safe(r.area)}</h3><b>${r.end ? "Restored" : "Ongoing"}</b></div><p>${stamp(r.start)} → ${stamp(r.end)}<br>Reference · ${safe(r.ref || "Awaiting reference")}</p><p>${safe(r.notes)}</p><div class="actions">${r.end ? "" : `<button class="primary" data-finish="${r.id}">Restored now</button>`}<button data-edit="${r.id}">Edit</button><button data-remove="${r.id}">Remove</button></div></article>`,
      )
      .join("") ||
    '<div class="empty"><h3>When did the taps run dry?</h3><p>Start an entry now or add a past interruption. Come back to add your municipal reference and restoration time.</p><button id="demo">Try sample timeline</button></div>';
  if (!records.length)
    get("demo").onclick = () =>
      book.save(
        [24, 2].map((h, i) => ({
          area: "Sample neighbourhood",
          ref: "DEMO-" + (i + 1),
          start: now - h * 3600000,
          end: i ? null : now - 21 * 3600000,
          notes: "Example entry",
        })),
      );
  const text =
    "Please follow up on these water interruptions (SAST).\n\n" +
    sorted
      .map((r) =>
        [
          r.area,
          stamp(r.start) + " – " + stamp(r.end),
          "Reference " + (r.ref || "pending"),
          r.notes,
        ]
          .filter(Boolean)
          .join("\n"),
      )
      .join("\n\n") +
    "\n\nPlease confirm the status and next steps.";
  get("draft").textContent = records.length
    ? text
    : "Your report will appear here. Review it before sharing. Nothing is submitted automatically.";
  get("copy").disabled = get("csv").disabled = !records.length;
  get("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      get("note").textContent = "Report copied.";
    } catch {
      prompt("Copy report", text);
    }
  };
  get("csv").onclick = () =>
    download("water-diary", [
      ["Area", "Start SAST", "End SAST", "Reference", "Notes"],
      ...sorted.map((r) => [
        r.area,
        stamp(r.start),
        stamp(r.end),
        r.ref,
        r.notes,
      ]),
    ]);
}
function edit(i) {
  const records = book.read(),
    form = get("form"),
    values = form.elements;
  form.reset();
  const record = records[i] ?? {
    area: records.at(-1)?.area || "",
    start: Date.now(),
  };
  for (const key of ["area", "ref", "notes"])
    values[key].value = record[key] || "";
  values.start.value = field(record.start);
  if (record.end) values.end.value = field(record.end);
  form.onsubmit = (e) => {
    e.preventDefault();
    const item = Object.fromEntries(new FormData(form));
    item.start = parse(item.start);
    item.end = parse(item.end);
    if (
      !item.area.trim() ||
      item.start > Date.now() ||
      item.end > Date.now() ||
      (item.end && item.end <= item.start)
    )
      return (get("warning").textContent =
        "Provide an area, use past times and place restoration after the start.");
    const next = records.slice();
    next[i] = item;
    if (book.save(next)) get("edit").close();
  };
  get("warning").textContent = "";
  get("edit").showModal();
}
get("add").onclick = () => edit(book.read().length);
get("records").onclick = (e) => {
  const [action, index] = Object.entries(e.target.dataset)[0] || [];
  if (!action) return;
  if (action === "edit") return edit(Number(index));
  const next = book.read().slice();
  if (action === "remove") next.splice(index, 1);
  else next[index] = { ...next[index], end: Date.now() };
  book.save(next);
};
render(book.read());
setInterval(() => {
  if (!get("edit").open) render(book.read());
}, 60000);
