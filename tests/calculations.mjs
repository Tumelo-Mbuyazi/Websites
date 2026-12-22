import assert from "node:assert/strict";
import { plan } from "../StockRun/plan.js";
import { minutes, selectEntries } from "../WaterDiary/timeline.js";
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

import { sampleTickets, validate, totals } from "../QueueLens/data.js";

// An interruption that starts before the filter window contributes only its overlap.
const day = 86400000;
const events = [
  { start: 2 * day, end: 4 * day, ref: "ABC" },
  { start: 9 * day, end: null, ref: "" },
];
assert.equal(selectEntries(events, 7, "all", 10 * day).total, 2 * 24 * 60);
assert.equal(selectEntries(events, 30, "missing", 10 * day).total, 24 * 60);
assert.equal(selectEntries(events, 30, "done", 10 * day).total, 2 * 24 * 60);

// The dashboard and ticket export must agree with the seeded database example.
const tickets = sampleTickets();
assert.equal(validate(tickets), true);
assert.equal(validate(tickets.slice(1)), false);
const summary = totals(tickets);
assert.equal(summary.length, 48);
assert.equal(
  summary.reduce((n, r) => n + r.tickets, 0),
  360,
);
assert.equal(
  summary.reduce((n, r) => n + r.late, 0),
  81,
);
console.log("Stock allocation, outage periods and support report checks passed.");

// Response-time performance must stay independent of promised updates.
import { clock, followUp, handover, snapshot } from "../QueueLens/handover.js";
assert.equal(clock(snapshot), "14:45");
assert.equal(followUp(null).status, "unset");
assert.equal(followUp(snapshot - 1).status, "overdue");
assert.equal(followUp(snapshot).label, "Due now");
assert.equal(followUp(snapshot + 30).status, "soon");
assert.equal(followUp(snapshot + 31).status, "later");
assert.ok(tickets[0].minutes < tickets[0].target);
assert.equal(handover(tickets[0]).status, "overdue");
for (const ticket of tickets) {
  const h = handover(ticket);
  assert.ok(h.owner && h.tried && h.message && h.next && h.subject);
  if (h.time) {
    assert.ok(h.lastAt < h.time && h.message.includes(h.time));
  } else {
    assert.equal(h.status, "unset");
    assert.doesNotMatch(h.message, /\d\d:\d\d/);
  }
}
console.log("Handover and follow-up checks passed.");
