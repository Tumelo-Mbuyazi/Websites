// Whole packs only. Prioritise the lowest percentage of target stock.
// Allocate one pack per product each round so one line cannot take every round.
export function plan(products, budget) {
  const lines = products
    .filter((p) => p.stock < p.target)
    .map((p) => ({
      ...p,
      need: Math.ceil((p.target - p.stock) / p.pack),
      buy: 0,
    }))
    .sort((a, b) => a.stock / a.target - b.stock / b.target);
  let remaining = budget;
  while (true) {
    const eligible = lines.filter((p) => p.buy < p.need && p.cost <= remaining);
    if (!eligible.length) break;
    // Skip full rounds in bulk for large targets.
    const total = eligible.reduce((n, p) => n + p.cost, 0);
    const rounds = Math.max(
      1,
      Math.min(
        Math.floor(remaining / total),
        ...eligible.map((p) => p.need - p.buy),
      ),
    );
    for (const p of eligible)
      if (p.cost * rounds <= remaining) {
        p.buy += rounds;
        remaining -= p.cost * rounds;
      }
  }
  return { lines, remaining, spent: budget - remaining };
}
