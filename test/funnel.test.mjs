import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { run, tmp } from "./helpers.mjs";

const h = (...s) => s.map((status, i) => ({ status, at: `2026-01-0${i + 1}T10:00:00Z` }));

test("funnel counts stages from history, groups by source and score band, and warns on small samples", () => {
  const dir = tmp();
  const rows = [
    { id: "1", source: "alerts", market: "remote", score: 85, status: "interview", history: h("found", "drafted", "approved", "applied", "interview") },
    { id: "2", source: "alerts", market: "remote", score: 72, status: "rejected", history: h("found", "applied", "rejected") },
    { id: "3", source: "boards", market: "hybrid", score: 74, status: "applied", history: h("found", "applied") },
    { id: "4", source: "boards", market: "hybrid", score: 40, status: "discarded", history: h("found", "discarded") },
  ];
  writeFileSync(join(dir, "opportunities.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  const out = run("tracker/funnel.mjs", [], { TRACKER_DIR: dir }).out;
  assert.match(out, /4 found · 3 applied · 2 responses \(67%\) · 1 interviews · 0 offers/);
  assert.match(out, /alerts\s+2\s+2\s+2 \(100%\)\s+1 \(50%\)\s+0/);
  assert.match(out, /70–79\s+2\s+2\s+1 \(50%\)/);
  assert.match(out, /Only 3 applications/);
});

test("an empty tracker says so", () => {
  assert.match(run("tracker/funnel.mjs", [], { TRACKER_DIR: tmp() }).out, /No opportunities/);
});
