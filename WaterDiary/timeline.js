// Compute the union of half-open intervals. Do not count overlapping reports twice.
export function minutes(records, now) {
  let until = 0,
    total = 0;
  for (const { start, end } of [...records].sort((a, b) => a.start - b.start)) {
    const finish = end ?? now;
    total += Math.max(0, finish - Math.max(start, until));
    until = Math.max(until, finish);
  }
  return Math.floor(total / 60000);
}

// Retain original timestamps on screen. Clamp dates only when adding time in the selected period.
export function selectEntries(records, days, status, now) {
  const since = days ? now - days * 86400000 : 0;
  const selected = records
    .map((record, id) => ({ ...record, id }))
    .filter((r) => {
      if ((r.end ?? now) < since || r.start > now) return false;
      if (status === "missing") return !r.ref?.trim();
      if (status === "open") return r.end == null;
      if (status === "done") return r.end != null;
      return true;
    })
    .sort((a, b) => b.start - a.start);
  const clipped = selected.map((r) => ({ ...r, start: Math.max(since, r.start) }));
  return { selected, total: minutes(clipped, now) };
}
