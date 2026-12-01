import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { run, tmp } from "./helpers.mjs";

// Minimal PDF-like buffer: page objects are what the counter looks for.
const fakePdf = (pages) => `%PDF-1.4\n1 0 obj << /Type /Pages /Count ${pages} >> endobj\n` + Array.from({ length: pages }, (_, i) => `${i + 2} 0 obj << /Type /Page /Parent 1 0 R >> endobj\n`).join("");

const app = ({ pages = 2, job, cv }) => {
  const dir = join(tmp(), "app"); mkdirSync(dir);
  writeFileSync(join(dir, "CV.pdf"), fakePdf(pages));
  if (job) writeFileSync(join(dir, "job.md"), job);
  if (cv) writeFileSync(join(dir, "cv.json"), JSON.stringify(cv));
  return dir;
};

const JOB = `# Head of Platform — Acme Corp
- **URL:** https://jobs.test/1
- **Salary:** not stated

Acme is hiring a Head of Platform. You will own the platform roadmap and Kubernetes clusters on AWS.
Platform reliability and platform cost matter. Experience with Terraform and Kubernetes is required; Terraform modules are a plus.
Acme values reliability.`;

test("page count passes at the limit and fails above it", () => {
  assert.match(run("cv/check.mjs", [app({ pages: 2 })]).out, /✓ CV.pdf: 2 page\(s\)/);
  const r = run("cv/check.mjs", [app({ pages: 3 })]);
  assert.equal(r.code, 1);
  assert.match(r.out, /✗ CV.pdf: 3 page\(s\) \(max 2\)/);
  assert.equal(run("cv/check.mjs", [app({ pages: 3 }), "--max-pages", "3"]).code, 0);
});

test("keyword coverage lists what the CV has and misses, ignoring metadata and the company name", () => {
  const cv = { summary: "Platform leader who ran Kubernetes on AWS with a focus on reliability." };
  const out = run("cv/check.mjs", [app({ job: JOB, cv })]).out;
  const [, has] = out.match(/in the CV: (.*)/);
  const [, missing] = out.match(/missing: +(.*)/);
  for (const k of ["platform", "kubernetes", "aws", "reliability"]) assert.ok(has.split(", ").includes(k), `${k} in ${has}`);
  assert.ok(missing.split(", ").includes("terraform"), missing);
  assert.doesNotMatch(out, /acme|salary|https/i);
});
