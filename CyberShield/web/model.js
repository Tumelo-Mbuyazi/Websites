export const levels = ["Critical", "High", "Medium", "Low"];
export const statuses = ["New", "Investigating", "Resolved", "False positive"];
export const campusNames = ["Mbombela", "Siyabuswa"];
export const colours = ["#ff657a", "#ffac59", "#ffda69", "#80a6ff"];
export const campusColors = ["#45e3bd", "#9684ff"];
export const open = (a) => statuses.slice(0, 2).includes(a.status);
export const fmt = (n) => n.toLocaleString("en-US");
export function clock(ts, seconds = false) {
  return new Date(1000 * (ts + 7200))
    .toISOString()
    .slice(11, seconds ? 19 : 16);
}
export const date = (ts) =>
  new Date(ts * 1000).toLocaleDateString("en-GB", {
    timeZone: "Africa/Johannesburg",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const at = (ts) => date(ts) + " · " + clock(ts, true) + " SAST";
export function series(rows, end, hours, n = 24) {
  let bins = new Array(n).fill(0);
  const span = hours * 3600;
  for (const x of rows) {
    const i = Math.min(n - 1, Math.floor(((x.ts - end + span) * n) / span));
    if (i >= 0 && x.ts <= end) bins[i]++;
  }
  return bins;
}
export function scope(raw, progress, campus, hours, local) {
  const end = raw.end + progress * 180;
  const visible = (x) =>
    x.ts <= end &&
    x.ts > end - hours * 3600 &&
    (campus === "All campuses" || campus === x.campus);
  const events = raw.events.filter(visible).reverse();
  const all = raw.alerts
    .filter((x) => x.ts <= end)
    .map((a) => {
      const record = {
        status: "New",
        owner: "Unassigned",
        version: 0,
        ...a,
        ...local?.edits[a.id],
      };
      const [title, level, logic, next] = raw.rules[a.rule];
      return { ...record, title, level, logic, next };
    })
    .reverse();
  const alerts = all.filter(visible);
  const active = alerts.filter(open);
  const stats = levels.map(
    (level) => active.filter((a) => a.level === level).length,
  );
  return {
    end,
    events,
    alerts,
    active,
    stats,
    all,
    campus,
    hours,
    history: local?.audit ?? raw.audit,
    raw,
  };
}
export function update(local, id, edit, user, prior, ts) {
  if ((edit.status === prior || !open(edit)) && !edit.note.trim())
    throw Error("Add an investigation note before saving.");
  const log = {
    ts,
    actor: user,
    action: prior === edit.status ? "Note added" : edit.status,
    ref: id,
    note: edit.note.trim(),
  };
  return {
    ...local,
    edits: { ...local.edits, [id]: { status: edit.status, owner: user } },
    audit: [log, ...local.audit],
  };
}
export function match(row, q) {
  return [
    row.id,
    row.rule,
    row.level,
    row.owner,
    row.title,
    row.kind,
    row.src,
    row.host,
    row.user,
    row.campus,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(q.toLowerCase().trim());
}
export function detail(e) {
  if (e.mb != null) return e.mb + " MB in " + e.seconds + " s";
  if (e.port) return "VLAN 70 · Port " + e.port;
  if (e.missed != null) return e.missed + " missed";
  if (e.approved != null) return e.approved ? "Approved" : "No approval";
  return e.user;
}
