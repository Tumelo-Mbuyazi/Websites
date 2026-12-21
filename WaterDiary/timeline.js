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
