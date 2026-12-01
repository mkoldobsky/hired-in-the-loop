import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { run, tmp } from "./helpers.mjs";

test("report renders one column per status, escapes text, links application files and flags due follow-ups", () => {
  const base = tmp(), dir = join(base, "tracker");
  mkdirSync(dir); mkdirSync(join(base, "applications", "a1"), { recursive: true });
  writeFileSync(join(base, "applications", "a1", "fit.md"), "# fit");
  const rows = [
    { id: "a1", status: "applied", score: 80, company: "Acme <script>", role: "CTO", next_action_at: "2000-01-01" },
    { id: "b2", status: "found", score: 60, company: "Beta", role: "VP Eng" },
  ];
  writeFileSync(join(dir, "opportunities.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  const out = join(base, "report.html");
  assert.equal(run("tracker/report.mjs", [out], { TRACKER_DIR: dir }).code, 0);
  const html = readFileSync(out, "utf8");
  assert.match(html, /Applied <span>1<\/span>/);
  assert.match(html, /Found <span>1<\/span>/);
  assert.match(html, /Acme &lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /href="applications\/a1\/fit.md">fit</);
  assert.match(html, /class="card due"/);
});
