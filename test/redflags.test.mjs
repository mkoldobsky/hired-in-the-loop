import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { scan } from "../sources/redflags.mjs";
import { run, tmp } from "./helpers.mjs";

const levels = (t) => scan(t).map((h) => `${h.level}:${h.label.split(" ")[0]}`);

test("classic scam patterns are high severity", () => {
  assert.ok(levels("You will need to pay a fee for the training materials.").some((l) => l.startsWith("high")));
  assert.ok(levels("Please buy two Apple gift cards for your equipment.").some((l) => l.startsWith("high")));
  assert.ok(levels("Send a copy of your passport and bank account details to start.").some((l) => l.startsWith("high")));
  assert.ok(levels("The interview will be held on Telegram with our HR team.").some((l) => l.startsWith("high")));
});

test("normal postings, including domain words like 'gift cards' or 'payments', are clean", () => {
  assert.deepEqual(scan("Build agents for finance: Shopify payouts, gift cards, 3PL reconciliation.\nOwn our payments platform."), []);
});

test("softer signals are medium/low", () => {
  assert.deepEqual(levels("Contact: hiring.team123@gmail.com"), ["medium:recruiter"]);
  assert.deepEqual(levels("Join our talent community for future opportunities."), ["low:evergreen"]);
});

test("the CLI exits 1 only on high severity", () => {
  const p = (t) => { const f = join(tmp(), "job.md"); writeFileSync(f, t); return f; };
  assert.equal(run("sources/redflags.mjs", [p("Reposted 2 weeks ago. Head of Engineering.")]).code, 0);
  assert.equal(run("sources/redflags.mjs", [p("Registration fee of $50 required.")]).code, 1);
});
