import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { run, tmp } from "./helpers.mjs";

const tracker = (dir) => (...args) => run("tracker/tracker.mjs", args, { TRACKER_DIR: dir });

test("add creates an opportunity in status found and logs it", () => {
  const dir = tmp(), t = tracker(dir);
  const r = t("add", JSON.stringify({ company: "Acme", role: "Head of Engineering", url: "https://x.test/jobs/1", score: 80 }));
  assert.equal(r.code, 0);
  assert.match(r.out, /^\d{4}-\d{2}-\d{2}-acme-head-of-engineering$/);
  const row = JSON.parse(t("get", r.out).out);
  assert.equal(row.status, "found");
  assert.equal(row.history.length, 1);
  assert.match(readFileSync(join(dir, "log.md"), "utf8"), /➕ Acme — Head of Engineering/);
});

test("add rejects duplicates by URL (ignoring query string) and by company+role", () => {
  const t = tracker(tmp());
  const id = t("add", JSON.stringify({ company: "Acme", role: "CTO", url: "https://x.test/jobs/1?ref=a" })).out;
  assert.equal(t("add", JSON.stringify({ company: "Other", role: "Other", url: "https://x.test/jobs/1?ref=b" })).out, `DUPLICATE ${id}`);
  assert.equal(t("add", JSON.stringify({ company: "ACME", role: "cto" })).out, `DUPLICATE ${id}`);
});

test("add requires company and role", () => {
  const r = tracker(tmp())("add", JSON.stringify({ company: "Acme" }));
  assert.equal(r.code, 1);
});

test("set changes status, records history with the note, and rejects unknown statuses", () => {
  const dir = tmp(), t = tracker(dir);
  const id = t("add", JSON.stringify({ company: "Acme", role: "VP Eng" })).out;
  assert.equal(t("set", id, JSON.stringify({ status: "drafted", note: "CV ready", cv_pdf: "a.pdf" })).out, "OK");
  const row = JSON.parse(t("get", id).out);
  assert.equal(row.status, "drafted");
  assert.equal(row.cv_pdf, "a.pdf");
  assert.equal(row.note, undefined, "note goes to history, not to the row");
  assert.deepEqual(row.history.at(-1).note, "CV ready");
  assert.equal(t("set", id, JSON.stringify({ status: "nope" })).code, 1);
  assert.match(readFileSync(join(dir, "log.md"), "utf8"), /found → drafted \(CV ready\)/);
});

test("list filters by status and sorts by score; stats counts by status; find searches", () => {
  const t = tracker(tmp());
  t("add", JSON.stringify({ company: "Low", role: "EM", score: 40 }));
  const hi = t("add", JSON.stringify({ company: "High", role: "CTO", score: 90 })).out;
  t("set", hi, JSON.stringify({ status: "applied" }));
  const lines = t("list").out.split("\n");
  assert.match(lines[0], /High/);
  assert.equal(t("list", "applied").out.split("\n").length, 1);
  assert.deepEqual(JSON.parse(t("stats").out), { found: 1, applied: 1 });
  assert.match(t("find", "high").out, /High — CTO/);
});

test("applying schedules a follow-up; a reply clears it; due lists what's pending", () => {
  const t = tracker(tmp());
  const a = t("add", JSON.stringify({ company: "Acme", role: "CTO" })).out;
  const b = t("add", JSON.stringify({ company: "Beta", role: "VP Eng" })).out;
  t("set", a, JSON.stringify({ status: "applied" }));
  t("set", b, JSON.stringify({ status: "applied", next_action_at: "2026-01-05" }));
  const ra = JSON.parse(t("get", a).out);
  const expected = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
  assert.equal(ra.next_action_at, expected);
  assert.match(t("due", "2026-01-05").out, /Beta — VP Eng/);
  assert.doesNotMatch(t("due", "2026-01-05").out, /Acme/);
  assert.match(t("due", expected).out, /Acme/);
  t("set", b, JSON.stringify({ status: "replied" }));
  assert.equal(JSON.parse(t("get", b).out).next_action_at, null);
  assert.equal(t("due", "2099-01-01").out.split("\n").filter(Boolean).length, 1);
});

test("discarding needs a reason, and reasons groups them by frequency", () => {
  const t = tracker(tmp());
  const ids = ["A", "B", "C"].map((c) => t("add", JSON.stringify({ company: c, role: "EM" })).out);
  const r = t("set", ids[0], JSON.stringify({ status: "discarded" }));
  assert.equal(r.code, 1);
  assert.match(r.err, /needs a reason/);
  t("set", ids[0], JSON.stringify({ status: "discarded", discard_reason: "On-site only" }));
  t("set", ids[1], JSON.stringify({ status: "discarded", discard_reason: "on-site only " }));
  t("set", ids[2], JSON.stringify({ status: "discarded", discard_reason: "too junior" }));
  const lines = t("reasons").out.split("\n");
  assert.match(lines[0], /^\s*2\s+on-site only\s+\(A, B\)/);
  assert.match(lines[1], /^\s*1\s+too junior/);
});
