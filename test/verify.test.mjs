import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { root, run, tmp } from "./helpers.mjs";

const MASTER = join(root, "cv/master.example.json");
const master = () => JSON.parse(readFileSync(MASTER, "utf8"));
const write = (obj, name = "cv.json") => { const p = join(tmp(), name); writeFileSync(p, typeof obj === "string" ? obj : JSON.stringify(obj)); return p; };
const verify = (cv, ...extra) => run("cv/verify.mjs", [write(cv), "--master", MASTER, ...extra]);

// A tailored CV that only selects and reorders: must pass.
const tailored = () => {
  const m = master();
  m.experience = [m.experience[1], m.experience[0]];
  m.experience[1].bullets = m.experience[1].bullets.slice(0, 2);
  m.summary = "Engineering leader in payments and e-commerce who led organizations of up to 40 engineers.";
  return m;
};

test("a CV that only selects, reorders and rephrases passes", () => {
  const r = verify(tailored());
  assert.equal(r.code, 0, r.out);
});

test("a new metric is flagged with its context", () => {
  const cv = tailored();
  cv.summary += " Cut costs by 47%.";
  const r = verify(cv);
  assert.equal(r.code, 1);
  assert.match(r.out, /number "47" is not in master \(in: ".*Cut costs by 47%/);
});

test("changing a role's title or period, or adding a role, is flagged", () => {
  const cv = tailored();
  cv.experience[0].title = "VP of Engineering";
  cv.experience[1].period = "2019 – Present";
  cv.experience.push({ id: "ghost", title: "CTO", company: "Ghost Inc", period: "2010", bullets: [] });
  const out = verify(cv).out;
  assert.match(out, /title "VP of Engineering" differs from master/);
  assert.match(out, /period "2019 – Present" differs/);
  assert.match(out, /this role is not in master/);
});

test("a translated period with the same dates is fine", () => {
  const cv = tailored();
  cv.experience[1].period = cv.experience[1].period.replace("Present", "Actualidad");
  assert.equal(verify(cv).code, 0);
});

test("a headline title the user never held is flagged; descriptors are not", () => {
  const cv = tailored();
  cv.headline = "Director of Engineering · Payments & Platform";
  assert.equal(verify(cv).code, 0, "held title + descriptor");
  cv.headline = "Chief Technology Officer · Payments";
  assert.match(verify(cv).out, /"Chief Technology Officer" is not a title held in master/);
});

test("unknown technical terms and vetoed phrases are flagged, also in the cover letter", () => {
  const cover = write("I scaled Kubernetes clusters on GCP and I'm a rockstar.", "cover.md");
  const r = verify(tailored(), "--cover", cover);
  assert.equal(r.code, 1);
  assert.match(r.out, /cover: term "GCP" is not in master/);
  assert.match(r.out, /cover: vetoed phrase "rockstar"/);
});

test("unknown capitalized names in prose are warnings, not errors", () => {
  const cv = tailored();
  cv.summary += " Partnered with Stripe on payouts.";
  const r = verify(cv);
  assert.equal(r.code, 0);
  assert.match(r.out, /"Stripe" doesn't appear in master/);
});
