import { get, ledger, download, safe } from "../shared/js/ledger.js";
import { selectEntries } from "./timeline.js";
const book = ledger("water-diary-v1", [], render);
const field = (time) => new Date(time + 7200000).toISOString().slice(0, 16);
const stamp = (time) => (time ? field(time).replace("T", " ") : "Ongoing");
const parse = (value) => (value ? Date.parse(value + ":00+02:00") : null);

const duration = (n) => Math.floor(n / 60) + "h " + (n % 60) + "m";
const period = get("range"),
  status = get("status");

function render(records) {
  const now = Date.now();
  const { selected, total } = selectEntries(records, Number(period.value), status.value, now);
  const ongoing = selected.filter((r) => !r.end).length;
  get("duration").textContent = duration(total) + " without water";
  get("openCount").textContent = ongoing + " ongoing";
  const timeline = selected
    .map(
      (r) => `<article>
 <div class="row"><h3>${safe(r.area)}</h3><b class="${r.end ? "resolved" : "active"}">${r.end ? "Restored" : "Ongoing"}</b></div>
 <p>${stamp(r.start)} → ${stamp(r.end)}</p>
 <p>${duration(Math.floor(((r.end ?? now) - r.start) / 60000))} · ${r.ref ? "Ref. " + safe(r.ref) : "Awaiting reference"}</p>
 ${r.notes ? "<p>" + safe(r.notes) + "</p>" : ""}
 <div class="actions">${r.end ? "" : '<button class="primary" data-finish="' + r.id + '">Restored now</button>'}
 <button data-edit="${r.id}">Edit</button><button data-remove="${r.id}">Remove</button></div>
 </article>`,
    )
    .join("");
  get("records").innerHTML = records.length
    ? timeline ||
      "<p>No entries match. Change the period or status to see other interruptions.</p>"
    : `<div class="empty"><h3>When did the taps run dry?</h3>
 <p>Log an interruption now. Add a reference or the time water returned when you have it.</p>
 <button id="demo">Try sample timeline</button></div>`;
  if (!records.length)
    get("demo").onclick = () => {
      resetFilters();
      book.save(
        [24, 2].map((h, i) => ({
          area: "Sample neighbourhood",
          ref: "DEMO-" + (i + 1),
          start: now - h * 3600000,
          end: i ? null : now - 21 * 3600000,
          notes: "Example entry",
        })),
      );
    };

  // Use the same filtered records for a printable letter and a spreadsheet.
  const text =
    "Please follow up on these water interruptions (SAST).\n\n" +
    selected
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
    "\n\nTime without water (" +
    period.selectedOptions[0].text.toLowerCase() +
    ", selected records) " +
    duration(total) +
    ".\nPlease confirm the status and next steps.";
  get("draft").textContent = selected.length
    ? text
    : "Your report will appear here when you log an interruption.";
  get("saveReport").disabled = get("csv").disabled = get("copy").disabled = !selected.length;
  get("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      get("note").textContent = "Report copied.";
    } catch {
      window.prompt("Copy report", text);
    }
  };
  get("saveReport").onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    link.download = "WaterDiary-follow-up.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  get("csv").onclick = () =>
    download("water-diary", [
      ["Area", "Start SAST", "End SAST", "Reference", "Notes"],
      ...selected.map((r) => [r.area, stamp(r.start), stamp(r.end), r.ref, r.notes]),
    ]);
}
function resetFilters() {
  period.value = "0";
  status.value = "all";
}
period.onchange = status.onchange = () => render(book.read());
function edit(i) {
  const records = book.read(),
    form = get("form"),
    values = form.elements;
  form.reset();
  const record = records[i] ?? {
    area: records.at(-1)?.area || "",
    start: Date.now(),
  };
  for (const key of ["area", "ref", "notes"]) values[key].value = record[key] || "";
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
    resetFilters();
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
  if (action === "remove") {
    if (!confirm("Remove this interruption from the timeline?")) return;
    next.splice(index, 1);
  } else next[index] = { ...next[index], end: Date.now() };
  book.save(next);
};
render(book.read());
setInterval(() => {
  if (!get("edit").open) render(book.read());
}, 60000);
