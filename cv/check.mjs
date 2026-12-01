#!/usr/bin/env node
// Deterministic checks for a tailored application folder: PDF page count and keyword coverage of the posting.
//
//   node cv/check.mjs applications/<id> [--max-pages 2]
//
// Reads <folder>/cv.json, the first PDF in the folder and <folder>/job.md.
// Exit 1 if the PDF has more pages than allowed. Keyword coverage is informational: paste it into fit.md.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const argv = process.argv.slice(2);
const i = argv.indexOf("--max-pages");
const maxPages = i >= 0 ? Number(argv.splice(i, 2)[1]) : 2;
const dir = argv[0];
if (!dir || !existsSync(dir)) { console.error("Usage: node cv/check.mjs applications/<id> [--max-pages 2]"); process.exit(2); }

export const pageCount = (buf) => (buf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;

// English and Spanish stop words: postings and their summaries can be in either.
const STOP = new Set(("a about above across after all also an and any are as at be been being both but by can could do does each either etc for from has have help how if in into is it its job just like may more most must new not of on or our out over per role should so some such than that the their them then there these they this those through to up us use using we well were what when where which while who will with within work working would you your years year team teams experience strong ability skills including across based within plus key make making build building drive driving own owning lead leading de la el en y que los las del con para por una un al se su sus como más mas o es lo le ya entre sobre sin muy hasta desde son ser este esta estos estas tu tus nuestro nuestra equipo equipos experiencia años rol puesto").split(" "));

// Drop the posting's metadata (title line's company, "- **URL:** ...", "- Salary: ...") so it doesn't count as keywords.
export const body = (job) => {
  const lines = job.split("\n");
  const title = (lines[0] ?? "").replace(/^#\s*/, "").split(/\s+[—–-]\s+/)[0];
  return [title, ...lines.slice(1).filter((l) => !/^\s*[-*]\s*(\*\*)?[^:*]{1,25}:(\*\*)?\s/.test(l) && !/https?:\/\//.test(l))].join("\n");
};
const words = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z][a-z0-9+#.-]*[a-z0-9+#]|[a-z]/g) ?? [];

// Keywords: recurring words and two-word phrases from the posting (ignoring stop words), plus every technical-looking term.
export const keywords = (raw, top = 25) => {
  const job = body(raw);
  // The company's own name (after "—" in the title line) is not a keyword.
  const company = new Set(words(((raw.split("\n")[0] ?? "").split(/\s+[—–]\s+/)[1]) ?? ""));
  const w = words(job).filter((x) => x.length > 2 && !STOP.has(x) && !company.has(x));
  const count = new Map();
  const add = (k) => count.set(k, (count.get(k) ?? 0) + 1);
  w.forEach(add);
  const all = words(job);
  for (let j = 0; j < all.length - 1; j++) if (!company.has(all[j]) && !company.has(all[j + 1]) && !STOP.has(all[j]) && !STOP.has(all[j + 1]) && all[j].length > 2 && all[j + 1].length > 2) add(`${all[j]} ${all[j + 1]}`);
  const tech = new Set((job.match(/\b(?:[A-Z]{2,}[a-z]*s?|[A-Z][a-z]+[A-Z][A-Za-z]*|[A-Za-z]+\.(?:js|ts|io)|[A-Za-z]+(?:\+\+|#))(?![\w])/g) ?? []).map((t) => t.toLowerCase()));
  const ranked = [...count.entries()].filter(([k, n]) => n >= 2 || (tech.has(k) && k.length > 2)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const seen = new Set(), out = [];
  for (const [k] of ranked) {
    if (seen.has(k) || [...seen].some((s) => s.includes(k))) continue; // skip a word already covered by a phrase
    seen.add(k); out.push(k);
    if (out.length >= top) break;
  }
  for (const t of tech) if (!seen.has(t) && (t.length > 2 || count.get(t) >= 2)) out.push(t);
  return out;
};

const strings = (v) => (typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === "object" ? Object.entries(v).filter(([k]) => !["_note", "tags", "id"].includes(k)).flatMap(([, x]) => strings(x)) : []);

let failed = false;
const pdf = readdirSync(dir).find((f) => f.toLowerCase().endsWith(".pdf"));
if (pdf) {
  const n = pageCount(readFileSync(join(dir, pdf)));
  failed = n > maxPages;
  console.log(`${failed ? "✗" : "✓"} ${pdf}: ${n} page(s) (max ${maxPages})`);
} else console.log("! no PDF in the folder: render it first (node cv/render.mjs)");

const cvPath = join(dir, "cv.json"), jobPath = join(dir, "job.md");
if (existsSync(cvPath) && existsSync(jobPath)) {
  const cvText = " " + words(strings(JSON.parse(readFileSync(cvPath, "utf8"))).join(" ")).join(" ") + " ";
  const kws = keywords(readFileSync(jobPath, "utf8"));
  const has = kws.filter((k) => cvText.includes(` ${k} `)), missing = kws.filter((k) => !cvText.includes(` ${k} `));
  console.log(`Keyword coverage: ${has.length}/${kws.length} (${kws.length ? Math.round((100 * has.length) / kws.length) : 0}%)`);
  console.log(`  in the CV: ${has.join(", ") || "—"}`);
  console.log(`  missing:   ${missing.join(", ") || "—"}`);
  console.log("  Missing keywords are either gaps (say so in fit.md) or real experience worded differently in master (rephrase, don't invent).");
} else console.log("! cv.json or job.md missing: keyword coverage skipped");
process.exit(failed ? 1 : 0);
