import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { run, tmp } from "./helpers.mjs";

test("demo setup builds a self-contained workspace with fictional data", () => {
  const ws = join(tmp(), "ws");
  const r = run("demo/setup.mjs", [], { DEMO_DIR: ws, CHROME_PATH: "/nonexistent" });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /not rendered: Chrome not found/);
  assert.match(readFileSync(join(ws, "CLAUDE.md"), "utf8"), /^> \*\*DEMO WORKSPACE\.\*\*/);
  assert.match(readFileSync(join(ws, "cv/master.json"), "utf8"), /Alex Rivera/);
  for (const f of ["job.md", "cv.json", "cover.md", "fit.md"]) assert.ok(existsSync(join(ws, "applications/demo-northwind-head-of-platform", f)), f);
  // The copied tracker works on the demo data (and only on it).
  const stats = spawnSync(process.execPath, [join(ws, "tracker/tracker.mjs"), "stats"], { encoding: "utf8", env: { ...process.env, TRACKER_DIR: "" } });
  assert.deepEqual(JSON.parse(stats.stdout), { drafted: 1, found: 1, applied: 1, interview: 1, rejected: 1, discarded: 1 });
});
