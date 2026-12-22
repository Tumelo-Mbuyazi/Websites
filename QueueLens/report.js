import { sampleTickets, totals, validate } from "./data.js";
import { download } from "../shared/js/ledger.js";
const el = (id) => document.getElementById(id);
const sum = (list, key) => list.reduce((n, x) => n + x[key], 0);
const percent = (a, b) => ((100 * a) / b).toFixed(1) + "%";
let data = [],
  tickets = [],
  rows = [],
  selected = [],
  page = 0;
const period = el("period"),
  category = el("category"),
  week = el("week"),
  timing = el("timing"),
  search = el("ticketSearch");
// Use ticket counts as weights so small queues do not skew the comparison.
function comparison(rows, scope) {
  const length = Number(el("period").value);
  const end = length === 12 ? 6 : 12 - length;
  const previous = data.filter(
    (r) =>
      r.week <= end && r.week > end - Math.min(length, 6) && (!scope || scope === r.category),
  );
  const current = rows.filter((r) => r.week > end);
  const rate = (values) => 100 * (1 - sum(values, "late") / sum(values, "tickets"));
  const delta = rate(current) - rate(previous);
  return (
    '<section class="box" id="trend"><h2>On-time trend</h2><p>Weeks ' +
    (end + 1) +
    "–12 compared with weeks " +
    (end - Math.min(length, 6) + 1) +
    "–" +
    end +
    "</p><strong>" +
    rate(previous).toFixed(1) +
    "% → " +
    rate(current).toFixed(1) +
    "% (" +
    (delta > 0 ? "+" : "") +
    delta.toFixed(1) +
    " percentage points)</strong></section>"
  );
}

// The upper chart covers the selected period. The ticket list can narrow it to one week.
function report() {
  const firstWeek = 13 - Number(period.value);
  const include = (t) =>
    t.week >= firstWeek && (!category.value || t.category === category.value);
  rows = data.filter(include);
  selected = tickets.filter(include);
  const count = sum(rows, "tickets"),
    late = sum(rows, "late");
  const groups = [...new Set(rows.map((t) => t.category))]
    .map((name) => {
      const group = rows.filter((r) => r.category === name);
      return {
        name,
        count: sum(group, "tickets"),
        late: sum(group, "late"),
        minutes: sum(group, "total_minutes"),
      };
    })
    .sort((a, b) => b.late / b.count - a.late / a.count);
  const weeks = Array.from({ length: Number(period.value) }, (_, i) => i + firstWeek);
  const previous = week.value;
  week.innerHTML =
    '<option value="">All weeks</option>' +
    weeks.map((w) => `<option value="${w}">Week ${w}</option>`).join("");
  if (weeks.includes(Number(previous))) week.value = previous;
  const values = weeks.map((w) =>
    sum(
      rows.filter((t) => t.week === w),
      "late",
    ),
  );
  const peak = Math.max(1, ...values);
  const metric = (label, value) =>
    `<div><span>${label}</span><strong>${value}</strong></div>`;
  el("output").innerHTML = `
 <div class="numbers">
 ${metric("Tickets", count)}${metric("On time", percent(count - late, count))}${metric("Late replies", late)}${metric("Average wait", Math.round(sum(rows, "total_minutes") / count) + " min")}
 </div>
 <div class="split">
 <section class="box week-box"><h2>Late replies by week</h2>
 <p>Choose a bar to filter the ticket details below.</p>
 <div class="bars">${weeks
   .map(
     (w, i) => `<button data-week="${w}" aria-label="Week ${w}, ${values[i]} late">
   <i style="height:${Math.max(2, (100 * values[i]) / peak)}%"><b>${values[i]}</b></i><span>W${w}</span></button>`,
   )
   .join("")}</div>
 <p id="weekDetail" role="status"></p></section>
 <section class="box" id="breakdown"><h2>Queue breakdown</h2>
 <p>Choose a team to see its results.</p>
 <table><thead><tr><th>Queue</th><th>Tickets</th><th>Late</th><th>On time</th></tr></thead>
 <tbody>${groups.map((g) => `<tr><td><button data-queue="${g.name}">${g.name}</button></td><td>${g.count}</td><td>${g.late}</td><td>${percent(g.count - g.late, g.count)}</td></tr>`).join("")}</tbody></table>
 ${category.value ? '<button data-queue="">Show all queues</button>' : ""}
 </section></div>
 ${comparison(rows, category.value)}`;
  el("tickets").hidden = false;
  filterTickets();
}

function filterTickets(n = 0) {
  const q = search.value.trim().toLowerCase().replace(/^#/, "");
  const filtered = selected.filter(
    (t) =>
      (!week.value || t.week === Number(week.value)) &&
      (!timing.value || timing.value === (t.minutes > t.target ? "late" : "on")) &&
      (String(t.ticket).includes(q) || t.category.toLowerCase().includes(q)),
  );
  const size = 10;
  page = Math.min(Math.max(0, n), Math.max(0, Math.ceil(filtered.length / size) - 1));
  const start = page * size;
  el("ticketRows").innerHTML = filtered.length
    ? `<table>
 <thead><tr><th>Ticket</th><th>Queue</th><th>Week</th><th>Wait</th><th>Target</th><th>Result</th></tr></thead>
 <tbody>${filtered
   .slice(start, start + size)
   .map(
     (t) =>
       `<tr><td>#${t.ticket}</td><td>${t.category}</td><td>${t.week}</td><td>${t.minutes} min</td><td>${t.target} min</td><td><b class="${t.minutes > t.target ? "late" : "met"}">${t.minutes > t.target ? "Late" : "On time"}</b></td></tr>`,
   )
   .join("")}</tbody></table>`
    : "<p>No tickets match these filters.</p>";
  el("range").textContent = filtered.length
    ? start + 1 + "–" + Math.min(filtered.length, start + size) + " of " + filtered.length
    : "0 tickets";
  el("prev").disabled = !page;
  el("next").disabled = start + size >= filtered.length;
  el("exportTickets").disabled = !filtered.length;
  el("exportTickets").onclick = () =>
    download("queuelens-tickets", [
      ["Ticket", "Week", "Queue", "Minutes", "Target", "Result"],
      ...filtered.map((t) => [
        t.ticket,
        t.week,
        t.category,
        t.minutes,
        t.target,
        t.minutes > t.target ? "Late" : "On time",
      ]),
    ]);
  const weekly = week.value ? rows.filter((r) => r.week === Number(week.value)) : rows;
  const total = sum(weekly, "tickets"),
    late = sum(weekly, "late");
  el("weekDetail").textContent =
    (week.value ? "Week " + week.value : "Period") +
    " · " +
    total +
    " tickets · " +
    late +
    " late · " +
    percent(total - late, total) +
    " on time · " +
    Math.round(sum(weekly, "total_minutes") / total) +
    " min average";
  document
    .querySelectorAll("[data-week]")
    .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.week === week.value)));
  // Filter links contain only known demo parameters. Free text stays on the device.
  const params = new URLSearchParams();
  for (const field of [period, category, week, timing])
    if (field.value) params.set(field.id, field.value);
  history.replaceState(null, "", "?" + params + location.hash);
}

function setOption(field, value) {
  if ([...field.options].some((o) => o.value === value)) field.value = value;
}
const initial = new URLSearchParams(location.search);
for (const field of [period, category, timing]) setOption(field, initial.get(field.id));
period.onchange = category.onchange = () => {
  week.value = "";
  search.value = "";
  report();
};
week.onchange = timing.onchange = search.oninput = () => filterTickets();
el("next").onclick = () => filterTickets(page + 1);
el("prev").onclick = () => filterTickets(page - 1);
el("resetQ").onclick = () => {
  period.value = "12";
  category.value = week.value = timing.value = search.value = "";
  report();
};
el("output").onclick = (e) => {
  const bar = e.target.closest("[data-week]"),
    queue = e.target.closest("[data-queue]");
  if (bar) {
    week.value = bar.dataset.week === week.value ? "" : bar.dataset.week;
    filterTickets();
  }
  if (queue) {
    category.value = queue.dataset.queue;
    search.value = "";
    report();
  }
};
el("method").onclick = () => {
  el("methodology").open = true;
  el("methodology").scrollIntoView();
};
el("shareQ").onclick = async () => {
  const url = location.href.split("#")[0];
  try {
    await navigator.clipboard.writeText(url);
    el("shareQ").textContent = "Link copied";
    setTimeout(() => (el("shareQ").textContent = "Copy report link"), 1800);
  } catch {
    window.prompt("Copy this report link", url);
  }
};
el("export").onclick = () =>
  download("queuelens", [
    ["week", "category", "tickets", "total_minutes", "late"],
    ...rows.map((r) => [r.week, r.category, r.tickets, r.total_minutes, r.late]),
  ]);

// Start with the exact SQL fixtures. If Supabase responds, preserve the visitor's filters.
tickets = sampleTickets();
data = totals(tickets);
report();
setOption(week, initial.get("week"));
filterTickets();
el("export").disabled = false;
el("state").textContent = "Sample data · Connecting to PostgreSQL…";
async function connect() {
  try {
    const incoming = await db(
      "support_samples?select=ticket,week,category,minutes,target&order=ticket",
    );
    if (!validate(incoming) || totals(incoming).length !== 48)
      throw Error("Incomplete sample");
    el("state").textContent = "PostgreSQL · Sample data";
    if (
      JSON.stringify(incoming.map((t) => [t.category, t.minutes])) !==
      JSON.stringify(tickets.map((t) => [t.category, t.minutes]))
    ) {
      tickets = incoming;
      data = totals(tickets);
      report();
    }
  } catch {
    el("state").innerHTML = "Local sample · <button>Refresh data</button>";
    el("state").querySelector("button").onclick = () => {
      el("state").textContent = "Connecting…";
      connect();
    };
  }
}
connect();
