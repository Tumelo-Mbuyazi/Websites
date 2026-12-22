// This deterministic example mirrors database/portfolio.sql, including integer division.
// It keeps the report usable when the demonstration database is unavailable.
export const targets = { Network: 90, Software: 90, Hardware: 120, Access: 60 };
export function sampleTickets() {
  const queues = Object.keys(targets);
  return Array.from({ length: 360 }, (_, index) => {
    const ticket = index + 1;
    const category = queues[ticket % 4];
    const minutes =
      6 + ((ticket * 37 + Math.floor(ticket / 9) * 11) % 95) + (ticket % 4 === 0 ? 26 : 0);
    return {
      ticket,
      week: 1 + Math.floor(index / 30),
      category,
      minutes,
      target: targets[category],
    };
  });
}
export function validate(tickets) {
  return (
    Array.isArray(tickets) &&
    tickets.length === 360 &&
    tickets.every(
      (t, i) =>
        t.ticket === i + 1 &&
        t.week === 1 + Math.floor(i / 30) &&
        Object.hasOwn(targets, t.category) &&
        t.target === targets[t.category] &&
        Number.isInteger(t.minutes) &&
        t.minutes >= 0,
    )
  );
}

// Aggregate once per week and queue. Keep the counts so averages can be weighted.
export function totals(tickets) {
  const map = new Map();
  for (const t of tickets) {
    const key = t.week + "-" + t.category;
    if (!map.has(key))
      map.set(key, {
        week: t.week,
        category: t.category,
        tickets: 0,
        late: 0,
        total_minutes: 0,
      });
    const group = map.get(key);
    group.tickets++;
    group.total_minutes += t.minutes;
    if (t.minutes > t.target) group.late++;
  }
  return [...map.values()].sort(
    (a, b) => a.week - b.week || a.category.localeCompare(b.category),
  );
}
