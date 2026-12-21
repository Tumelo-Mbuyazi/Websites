const el = (id) => document.getElementById(id);
let data = [],
  rows = [];
const sum = (list, key) => list.reduce((n, x) => n + x[key], 0);
const percent = (a, b) => ((100 * a) / b).toFixed(1) + "%";
// Use ticket counts as weights so small queues do not skew the comparison.
function comparison(rows, scope) {
  const length = Number(el("period").value);
  const end = length === 12 ? 6 : 12 - length;
  const previous = data.filter(
    (r) =>
      r.week <= end &&
      r.week > end - Math.min(length, 6) &&
      (!scope || scope === r.category),
  );
  const current = rows.filter((r) => r.week > end);
  const rate = (values) =>
    100 * (1 - sum(values, "late") / sum(values, "tickets"));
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
function report() {
  const scope = el("category").value;
  rows = data.filter(
    (r) =>
      r.week > 12 - Number(el("period").value) &&
      (!scope || r.category === scope),
  );
  if (!rows.length) return;
  const count = sum(rows, "tickets"),
    late = sum(rows, "late");
  const stat = (name, value) =>
    '<div class="stat"><small>' +
    name +
    "</small><strong>" +
    value +
    "</strong></div>";
  const groups = [...new Set(rows.map((r) => r.category))]
    .map((category) => {
      const group = rows.filter((r) => r.category === category);
      return {
        category,
        count: sum(group, "tickets"),
        late: sum(group, "late"),
      };
    })
    .sort((a, b) => b.late / b.count - a.late / a.count);
  const weeks = [...new Set(rows.map((r) => r.week))].sort((a, b) => a - b);
  const worst = groups[0];
  el("output").innerHTML = `<section class="grid">
    ${stat("Tickets", count)}${stat("On time", percent(count - late, count))}${stat("Mean response", Math.round(sum(rows, "total_minutes") / count) + " min")}</section>
    <section class="box"><h2>Late replies by week</h2>
    <p>${late} of ${count} replies missed their target.</p>
    <div class="bars">${weeks
      .map((w) => {
        const n = sum(
          rows.filter((r) => r.week === w),
          "late",
        );
        return (
          '<button class="bar" aria-label="Week ' +
          w +
          ", " +
          n +
          ' late" data-week="' +
          w +
          '" style="height:' +
          Math.max(
            2,
            (180 * n) /
              Math.max(
                1,
                ...weeks.map((k) =>
                  sum(
                    rows.filter((r) => r.week === k),
                    "late",
                  ),
                ),
              ),
          ) +
          'px"><span>W' +
          w +
          "</span><b>" +
          n +
          "</b></button>"
        );
      })
      .join(
        "",
      )}</div><p id="weekDetail" aria-live="polite">Select a bar to see that week’s performance.</p></section>
    <section class="box" id="breakdown"><h2>Queue breakdown</h2>
    <p>${worst.category} missed ${percent(worst.late, worst.count)} of its targets${groups.length > 1 ? ", the highest rate in this selection" : ""}.</p>
    <table><thead><tr><th>Queue</th><th>Tickets</th><th>Late</th><th>On time</th></tr></thead>
    <tbody>${groups.map((r) => "<tr><td>" + r.category + "</td><td>" + r.count + "</td><td>" + r.late + "</td><td>" + percent(r.count - r.late, r.count) + "</td></tr>").join("")}</tbody></table></section>${comparison(rows, scope)}`;
}
const params = new URLSearchParams(location.search);
for (const key of ["period", "category"]) {
  const input = el(key);
  if ([...input.options].some((o) => o.value === params.get(key)))
    input.value = params.get(key);
  input.onchange = refresh;
}
function refresh() {
  const query = new URLSearchParams({
    period: el("period").value,
    category: el("category").value,
  });
  history.replaceState(null, "", "?" + query);
  report();
}
el("resetQ").onclick = () => {
  el("period").selectedIndex = 0;
  el("category").selectedIndex = 0;
  refresh();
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
el("output").onclick = (e) => {
  const btn = e.target.closest("[data-week]");
  if (!btn) return;
  document
    .querySelectorAll("[data-week]")
    .forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
  const group = rows.filter((x) => x.week === Number(btn.dataset.week));
  const total = sum(group, "tickets"),
    late = sum(group, "late");
  el("weekDetail").textContent =
    "Week " +
    btn.dataset.week +
    " · " +
    total +
    " tickets · " +
    late +
    " late · " +
    percent(total - late, total) +
    " on time · " +
    Math.round(sum(group, "total_minutes") / total) +
    " min average";
};
el("export").onclick = () => {
  const csv = [
    "week,category,tickets,total_minutes,late",
    ...rows.map((r) =>
      [r.week, r.category, r.tickets, r.total_minutes, r.late].join(","),
    ),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "queuelens.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
async function load() {
  try {
    data = await db("queue_metrics?select=*&order=week,category");
    if (
      data.length !== 48 ||
      !data.every(
        (r) =>
          ["Software", "Hardware", "Access", "Network"].includes(r.category) &&
          [r.week, r.tickets, r.total_minutes, r.late].every(Number.isInteger),
      )
    )
      throw Error();
    el("state").textContent = "Connected to PostgreSQL · 12 sample weeks";
    report();
    el("export").disabled = false;
  } catch {
    el("state").innerHTML = "Report unavailable. <button>Retry</button>";
    el("state").querySelector("button").onclick = load;
  }
}
load();
