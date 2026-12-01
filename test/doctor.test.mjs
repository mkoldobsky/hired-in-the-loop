import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { root, tmp } from "./helpers.mjs";

// doctor.mjs checks the folder it lives in, so each test copies it to a fresh one.
const sandbox = () => {
  const d = tmp();
  for (const f of ["doctor.mjs", "cv/validate.mjs", "cv/master.example.json", "config/search-profile.example.json"]) {
    mkdirSync(join(d, f, ".."), { recursive: true });
    cpSync(join(root, f), join(d, f));
  }
  mkdirSync(join(d, "tracker"));
  return d;
};
const doctor = (d) => {
  const r = spawnSync(process.execPath, [join(d, "doctor.mjs")], { encoding: "utf8", env: { ...process.env, CHROME_PATH: process.execPath } });
  return { code: r.status, out: r.stdout };
};

test("a fresh clone lists the missing CV and search profile with their fixes", () => {
  const r = doctor(sandbox());
  assert.equal(r.code, 1);
  assert.match(r.out, /✗ cv\/master.json[\s\S]*import my CV/);
  assert.match(r.out, /✗ config\/search-profile.json[\s\S]*cp config\/search-profile.example.json/);
});

test("with a valid CV and an edited profile, it's ready", () => {
  const d = sandbox();
  const cv = readFileSync(join(d, "cv/master.example.json"), "utf8").replace(/Alex Rivera/g, "Sam Doe").replace(/ \(fictional\)/g, "").replace(/example\.com/g, "mail.test");
  writeFileSync(join(d, "cv/master.json"), cv);
  const p = JSON.parse(readFileSync(join(d, "config/search-profile.example.json"), "utf8"));
  p.roles.primary = ["CTO"];
  writeFileSync(join(d, "config/search-profile.json"), JSON.stringify(p));
  const r = doctor(d);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Ready/);
});

test("the example CV copied as-is is reported as not valid", () => {
  const d = sandbox();
  cpSync(join(d, "cv/master.example.json"), join(d, "cv/master.json"));
  assert.match(doctor(d).out, /✗ cv\/master.json is valid/);
});
