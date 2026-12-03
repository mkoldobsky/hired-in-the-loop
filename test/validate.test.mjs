import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { root, run, tmp } from "./helpers.mjs";

const example = () => JSON.parse(readFileSync(join(root, "cv/master.example.json"), "utf8"));
const write = (cv) => { const p = join(tmp(), "cv.json"); writeFileSync(p, JSON.stringify(cv)); return p; };
// The example file is flagged on purpose (it's fictional data); this makes a "real-looking" copy.
const realLooking = () => JSON.parse(JSON.stringify(example()).replace(/Alex Rivera/g, "Sam Doe").replace(/ \(fictional\)/g, "").replace(/example\.com/g, "mail.test"));

test("the untouched example is rejected as leftover example data", () => {
  const r = run("cv/validate.mjs", [join(root, "cv/master.example.json")]);
  assert.equal(r.code, 1);
  assert.match(r.out, /still contains data from master.example.json/);
});

test("a complete CV passes", () => {
  const r = run("cv/validate.mjs", [write(realLooking())]);
  assert.equal(r.code, 0, r.out);
});

test("TODOs and missing required fields are errors", () => {
  const cv = realLooking();
  cv.experience[0].period = "TODO: ask start date";
  delete cv.headline;
  const r = run("cv/validate.mjs", [write(cv)]);
  assert.equal(r.code, 1);
  assert.match(r.out, /pending, ask the user: TODO: ask start date/);
  assert.match(r.out, /headline is missing/);
});

test("garbled encoding is an error", () => {
  const cv = realLooking();
  cv.name = "Sam MÃ©ndez";
  assert.match(run("cv/validate.mjs", [write(cv)]).out, /garbled characters/);
});
