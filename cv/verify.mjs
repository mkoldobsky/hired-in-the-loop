#!/usr/bin/env node
// Checks that a tailored CV (and optionally its cover letter) only uses facts from master.json.
// Rule 1 ("never invent") in code: it flags what a reviewer would have to catch by eye.
//
//   node cv/verify.mjs <cv.json> [--cover cover.md] [--master cv/master.json]
//
// Errors (exit 1) — the tailored files contain something that isn't in master:
//   - a number (metric, team size, year, %) that appears nowhere in master;
//   - a role whose title, company or period differs from master, or a role master doesn't have;
//   - a job title in the headline the user never held;
//   - a degree or school not in master;
//   - a technical term (acronyms, CamelCase, names with digits or dots: AWS, GraphQL, Node.js, S3) that isn't in master;
//   - a phrase listed in master's "vetoed_phrases".
// Warnings — worth a look, not blocking:
//   - capitalized words mid-sentence that don't appear in master (often a product or company name).
//
// What it can NOT catch: two true facts merged into one false claim, or a verb that inflates a fact
// ("helped" → "led"). That still needs the user's review.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv.splice(i, 2)[1] : undefined; };
const coverPath = opt("--cover");
const masterPath = opt("--master") ?? join(here, "master.json");
const cvPath = argv[0];
if (!cvPath) { console.error("Usage: node cv/verify.mjs <cv.json> [--cover cover.md] [--master cv/master.json]"); process.exit(2); }
for (const p of [cvPath, masterPath, coverPath].filter(Boolean)) if (!existsSync(p)) { console.error(`Not found: ${p}`); process.exit(2); }

const master = JSON.parse(readFileSync(masterPath, "utf8"));
const cv = JSON.parse(readFileSync(cvPath, "utf8"));
const cover = coverPath ? readFileSync(coverPath, "utf8") : "";

export const strings = (v, skip = new Set(["_note", "tags", "id", "lang", "labels", "vetoed_phrases"])) => {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap((x) => strings(x, skip));
  if (v && typeof v === "object") return Object.entries(v).filter(([k]) => !skip.has(k)).flatMap(([, x]) => strings(x, skip));
  return [];
};
const fold = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "'");
const masterText = fold(strings(master).join("\n"));

// Numbers: "1,200" → 1200, "3.5" stays; "60d→48h" → 60 and 48. Compared as whole tokens.
// "1,950" and "1.950" (thousands separators) → 1950.
const numbers = (s) => (s.match(/(?<![A-Za-z])\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,](?=\d{3}(?!\d))/g, "")).map((n) => n.replace(/^0+(?=\d)/, ""));
const masterNumbers = new Set(numbers(strings(master).join("\n")));

// Technical-looking terms: acronyms (AWS, GCP), CamelCase (GraphQL, MLOps), names with digits/dots/+/# (S3, Node.js, C#).
const TECH = /\b(?:[A-Z]{2,}[a-z]*s?|[A-Z][a-z]+[A-Z][A-Za-z]*|[A-Za-z]+[0-9][A-Za-z0-9]*|[A-Za-z]+\.(?:js|ts|io|net|ai)|[A-Za-z]+(?:\+\+|#))(?![\w])/g;
const COMMON_ACRONYMS = new Set(["UU", "EE", "CV", "OK", "I", "AI", "IT", "HR", "US", "USA", "UK", "EU", "CEO", "CTO", "CFO", "COO", "VP", "PM", "PMS", "QA", "KPI", "KPIS", "OKR", "OKRS", "B2B", "B2C", "SAAS", "API", "APIS", "ART", "UTC", "LATAM"]);

const TITLE_WORD = /\b(cto|cio|cpo|vp|vice president|head|director|manager|lead|chief|architect|engineer|officer|founder|partner|consultant)\b/i;
const sentences = (s) => s.split(/(?<=[.!?:;])\s+|\n+|\s+[·|•]\s+/);

const errors = [], warnings = [];
const around = (t, needle) => { const i = Math.max(0, t.search(new RegExp(needle.replace(/\./g, "[.,]?")))); return t.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, " "); };
const err = (where, msg) => errors.push(`${where}: ${msg}`);

// 1. Roles must exist in master with the same title, company and period.
const masterRoles = [...(master.experience ?? []), ...(master.ventures ?? [])];
for (const key of ["experience", "ventures"]) {
  (cv[key] ?? []).forEach((r, i) => {
    const where = `${key}[${i}] (${r.company ?? r.id ?? "?"})`;
    const m = masterRoles.find((x) => (r.id && x.id === r.id)) ?? masterRoles.find((x) => fold(x.company) === fold(r.company ?? "") && fold(x.title) === fold(r.title ?? ""));
    if (!m) return err(where, "this role is not in master");
    for (const f of ["title", "company"]) if ((r[f] ?? "") !== (m[f] ?? "")) err(where, `${f} "${r[f]}" differs from master "${m[f]}"`);
    // Periods may be translated ("Present" → "Actualidad"), so compare their numbers (years, days).
    if (numbers(r.period ?? "").join() !== numbers(m.period ?? "").join()) err(where, `period "${r.period}" differs from master "${m.period}"`);
  });
}

// 2. Headline titles must be titles the user held (in a role or in master's own headline).
const heldTitles = fold([...masterRoles.map((r) => r.title), master.headline ?? ""].join("\n"));
for (const part of String(cv.headline ?? "").split(/\s*[·|,/]\s*/)) {
  if (TITLE_WORD.test(part) && !heldTitles.includes(fold(part.trim()))) err("headline", `"${part.trim()}" is not a title held in master`);
}

// 3. Education.
(cv.education ?? []).forEach((e, i) => {
  if (!(master.education ?? []).some((m) => m.degree === e.degree && m.school === e.school)) err(`education[${i}]`, `"${e.degree} — ${e.school}" is not in master (if it's a translation, ask the user and add it to master once)`);
});

// 4. Numbers, technical terms, vetoed phrases and unknown names — over every text field and the cover letter.
const texts = [...strings(cv).map((t) => ["cv", t]), ...(cover ? [["cover", cover]] : [])];
// Prose (where a new name would slip in): summary, descriptions, bullets, cover. Labels like competencies are Title Case by design.
const prose = [cv.summary, ...[...(cv.experience ?? []), ...(cv.ventures ?? [])].flatMap((r) => [r.description, ...strings(r.bullets ?? [])])].filter(Boolean).map((t) => ["cv", t]).concat(cover ? [["cover", cover]] : []);
const seen = new Set();
const once = (k) => (seen.has(k) ? false : seen.add(k));
for (const [src, t] of texts) {
  for (const n of numbers(t)) if (!masterNumbers.has(n) && once(`n${n}`)) err(src, `number "${n}" is not in master (in: "…${around(t, n)}…")`);
  for (const term of t.match(TECH) ?? []) {
    if (COMMON_ACRONYMS.has(term.toUpperCase()) || masterText.includes(fold(term))) continue;
    if (/^\d/.test(term)) continue;
    if (once(`t${term}`)) err(src, `term "${term}" is not in master`);
  }
  for (const v of master.vetoed_phrases ?? []) if (fold(t).includes(fold(v)) && once(`v${v}`)) err(src, `vetoed phrase "${v}"`);
}
for (const [src, t] of prose) {
  for (const s of sentences(t)) {
    const words = s.trim().split(/\s+/).slice(1); // skip the sentence's first word
    for (const w of words) {
      const clean = w.replace(/^[("“'¿¡]+|[)"”',.;:!?]+$/g, "");
      if (!/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}$/.test(clean)) continue;
      if (masterText.includes(fold(clean)) || once(`w${clean}`) === false) continue;
      warnings.push(`${src}: "${clean}" doesn't appear in master (a name? check it's real and relevant)`);
    }
  }
}

console.log(`${cvPath}${coverPath ? ` + ${coverPath}` : ""} vs ${masterPath}`);
errors.forEach((e) => console.log(`  ✗ ${e}`));
warnings.forEach((w) => console.log(`  ! ${w}`));
if (!errors.length) console.log(warnings.length ? `  ✓ no invented facts found (${warnings.length} warning(s) to review)` : "  ✓ no invented facts found");
console.log("  Note: this can't detect two true facts merged into one false claim, or inflated verbs. Review those by reading.");
process.exit(errors.length ? 1 : 0);
