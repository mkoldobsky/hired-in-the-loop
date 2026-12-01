#!/usr/bin/env node
// Conversion funnel from the tracker's history: by source, market and score band.
//   node tracker/funnel.mjs [--by source|market|score|all]
//
// Stages, counted from each opportunity's history (not only its current status):
//   applied → response (any reply, including a rejection by a person or an ATS) → interview → offer
// Small numbers mean little: the report says so below 20 applications.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const DB = join(process.env.TRACKER_DIR || here, "opportunities.jsonl");
const rows = existsSync(DB) ? readFileSync(DB, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const i = process.argv.indexOf("--by");
const by = i >= 0 ? process.argv[i + 1] : "all";

const reached = (r, statuses) => r.status && (statuses.includes(r.status) || (r.history ?? []).some((h) => statuses.includes(h.status)));
const applied = (r) => reached(r, ["applied", "replied", "interview", "offer"]) || (r.status === "rejected" && (r.history ?? []).some((h) => h.status === "applied"));
const responded = (r) => applied(r) && reached(r, ["replied", "interview", "offer", "rejected"]);
const interviewed = (r) => reached(r, ["interview", "offer"]);
const offered = (r) => reached(r, ["offer"]);
const firstAt = (r, sts) => (r.history ?? []).find((h) => sts.includes(h.status))?.at;
const days = (a, b) => (new Date(b) - new Date(a)) / 864e5;

export const band = (s) => (s == null ? "no score" : s >= 80 ? "80+" : s >= 70 ? "70–79" : s >= 60 ? "60–69" : "<60");
const KEYS = { source: (r) => r.source ?? "?", market: (r) => r.market ?? "?", score: (r) => band(r.score) };

const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "–");
const table = (title, key) => {
  const groups = new Map();
  rows.forEach((r) => { const k = key(r); groups.set(k, [...(groups.get(k) ?? []), r]); });
  console.log(`\n${title}`);
  console.log(`${"".padEnd(22)}${"found".padStart(6)}${"applied".padStart(9)}${"response".padStart(14)}${"interview".padStart(15)}${"offer".padStart(7)}`);
  [...groups.entries()].sort((a, b) => b[1].length - a[1].length).forEach(([k, rs]) => {
    const ap = rs.filter(applied).length, re = rs.filter(responded).length, iv = rs.filter(interviewed).length, of = rs.filter(offered).length;
    console.log(`${String(k).slice(0, 21).padEnd(22)}${String(rs.length).padStart(6)}${String(ap).padStart(9)}${`${re} (${pct(re, ap)})`.padStart(14)}${`${iv} (${pct(iv, ap)})`.padStart(15)}${String(of).padStart(7)}`);
  });
};

if (!rows.length) { console.log("No opportunities in the tracker yet."); process.exit(0); }
const ap = rows.filter(applied);
const waits = ap.map((r) => [firstAt(r, ["applied"]), firstAt(r, ["replied", "interview", "offer", "rejected"])]).filter(([a, b]) => a && b).map(([a, b]) => days(a, b)).sort((a, b) => a - b);
const median = waits.length ? waits[Math.floor(waits.length / 2)] : null;

console.log(`Funnel: ${rows.length} found · ${ap.length} applied · ${ap.filter(responded).length} responses (${pct(ap.filter(responded).length, ap.length)}) · ${rows.filter(interviewed).length} interviews · ${rows.filter(offered).length} offers`);
if (median != null) console.log(`Median time to first response: ${median < 1 ? "<1" : Math.round(median)} day(s) (${waits.length} responses)`);
if (by === "all" || by === "source") table("By source", KEYS.source);
if (by === "all" || by === "market") table("By market", KEYS.market);
if (by === "all" || by === "score") table("By score band (is the tailor threshold in the right place?)", KEYS.score);
if (ap.length < 20) console.log(`\nOnly ${ap.length} applications: treat these rates as anecdotes, not evidence. Look again past ~20.`);
