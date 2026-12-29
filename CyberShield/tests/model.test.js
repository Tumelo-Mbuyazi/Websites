import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { scope, series, match, update, clock } from "../web/model.js";
import { download } from "../web/report.js";
import { PDFDocument } from "pdf-lib";
const raw = JSON.parse(readFileSync(new URL("../demo.json", import.meta.url)));
const base = { edits: {}, audit: [] };
const all = scope(raw, 0, "All campuses", 24, base);
test("Campus and time ranges partition the workload and exclude future records", () => {
  assert.equal(clock(raw.end), "16:00");
  assert.equal(all.events.length, 1956);
  assert.equal(all.alerts.length, 18);
  const mb = scope(raw, 0, "Mbombela", 24, base);
  const sy = scope(raw, 0, "Siyabuswa", 24, base);
  assert.equal(mb.events.length + sy.events.length, all.events.length);
  assert.equal(
    series(mb.events, raw.end, 24).reduce((a, b) => a + b, 0),
    mb.events.length,
  );
  for (const hours of [1, 6, 24])
    for (const step of [0, 5, 24]) {
      const v = scope(raw, step, "All campuses", hours, base);
      assert(
        v.alerts.every((a) => a.ts <= v.end && a.ts > v.end - 3600 * hours),
      );
      assert(
        v.events.every((e) => e.ts <= v.end && e.ts > v.end - 3600 * hours),
      );
      assert.equal(
        v.stats.reduce((a, b) => a + b),
        v.active.length,
      );
    }
});
test("Decision requires a note, changes count and leaves an audit record", () => {
  const a = all.alerts[0];
  assert(match(a, "sign-in"));
  assert(match(a, a.src));
  assert.throws(() =>
    update(
      base,
      a.id,
      { status: "Resolved", note: " " },
      "analyst",
      "New",
      all.end,
    ),
  );
  const state = update(
    base,
    a.id,
    { status: "Resolved", note: "Reviewed sign-in" },
    "analyst",
    "New",
    all.end,
  );
  const v = scope(raw, 0, "All campuses", 24, state);
  assert.equal(v.active.length, 17);
  assert.equal(v.history[0].ref, a.id);
  assert.equal(v.alerts[0].owner, "analyst");
});
test("Incident and summary produce readable PDFs", async () => {
  let blob;
  global.document = { createElement: () => ({ click() {} }) };
  URL.createObjectURL = (b) => {
    blob = b;
    return "blob:test";
  };
  const timer = global.setTimeout;
  for (const a of [all.alerts[0], undefined]) {
    global.setTimeout = (f, n, ...args) => timer(f, n, ...args).unref();
    try {
      await download(all, a, true);
    } finally {
      global.setTimeout = timer;
    }
    const bytes = await blob.arrayBuffer();
    const doc = await PDFDocument.load(bytes);
    assert(doc.getPageCount() >= (a ? 1 : 2));
    if (process.env.REVIEW_PDF)
      writeFileSync(
        process.env.REVIEW_PDF + (a ? "incident" : "summary") + ".pdf",
        new Uint8Array(bytes),
      );
  }
});
