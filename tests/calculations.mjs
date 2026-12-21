import assert from "node:assert/strict";
import { plan } from "../StockRun/plan.js";
import { minutes } from "../WaterDiary/timeline.js";
const products = [
  { stock: 0, target: 11, pack: 5, cost: 525 },
  { stock: 2, target: 5, pack: 3, cost: 100 },
];
assert.equal(plan(products, 2000).spent, 1675);
assert.equal(plan(products, 0).spent, 0);
assert.deepEqual(
  plan(products, 625).lines.map((p) => p.buy),
  [1, 1],
);
for (let budget = 0; budget < 2000; budget++) {
  const { lines, remaining, spent } = plan(products, budget);
  assert.equal(remaining + spent, budget);
  assert.ok(remaining >= 0 && lines.every((p) => p.buy <= p.need));
}
assert.equal(
  minutes(
    [
      { start: 60000, end: 180000 },
      { start: 0, end: 120000 },
      { start: 240000, end: null },
    ],
    360000,
  ),
  5,
);
assert.equal(minutes([], 360000), 0);
