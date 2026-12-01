import { test } from "node:test";
import assert from "node:assert/strict";
import { norm, decode, strip, US_ONLY, regionLocked, isTracked } from "../sources/lib.mjs";

test("norm drops accents, parentheses and punctuation", () => {
  assert.equal(norm("Méndez & Co. (Remote)"), "mendezco");
});

test("decode and strip turn posting HTML into plain text", () => {
  assert.equal(decode("a &amp; b &#x27;c&#x27;"), "a & b 'c'");
  assert.equal(strip("<p>Hello</p><ul><li>one</li><li>two</li></ul>"), "Hello\n\none\n\ntwo");
  assert.equal(strip("&lt;b&gt;bold&lt;/b&gt;"), "bold", "double-encoded HTML (Greenhouse) is decoded before stripping");
});

test("US_ONLY catches region-locked remote postings", () => {
  assert.ok(US_ONLY.test("Remote (US only)"));
  assert.ok(US_ONLY.test("Fully remote (US/Canada)"));
  assert.ok(!US_ONLY.test("Remote, worldwide"));
});

test("isTracked matches by company prefix and role containment", () => {
  const tracked = [{ company: "Acme Inc", role: "Head of Engineering" }];
  assert.ok(isTracked({ company: "Acme", role: "Head of Engineering, Platform" }, tracked));
  assert.ok(!isTracked({ company: "Acme", role: "CTO" }, tracked));
  assert.ok(!isTracked({ company: "Other", role: "Head of Engineering" }, tracked));
});

test("regionLocked catches 'X Only' locations unless they also say worldwide", () => {
  assert.ok(regionLocked("UK Only"));
  assert.ok(regionLocked("Remote (US only)"));
  assert.ok(!regionLocked("Anywhere in the World"));
  assert.ok(!regionLocked("USA Only | Anywhere in the World"), "a posting listing both is open worldwide");
  assert.ok(!regionLocked("Europe"));
});
