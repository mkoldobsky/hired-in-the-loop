#!/usr/bin/env node
// Static HTML board of the pipeline, generated from the tracker. No server, no account, no dependencies.
//   node tracker/report.mjs [out.html]   (default: tracker/report.html, git-ignored)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dir = process.env.TRACKER_DIR || here;
const DB = join(dir, "opportunities.jsonl");
const out = resolve(process.argv[2] ?? join(dir, "report.html"));
const appsRoot = join(dir, "..", "applications");

const rows = existsSync(DB) ? readFileSync(DB, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const day = (s) => (s ? String(s).slice(0, 10) : "");
const today = new Date().toISOString().slice(0, 10);

const COLUMNS = [
  ["found", "Found"], ["drafted", "Waiting for your OK"], ["approved", "Approved"], ["applied", "Applied"],
  ["replied", "Replied"], ["interview", "Interview"], ["offer", "Offer"], ["rejected", "Rejected"], ["discarded", "Discarded"],
];
const FILES = ["job.md", "fit.md", "cover.md", "prep.md", "debrief.md", "emails.md"];

const card = (r) => {
  const folder = join(appsRoot, r.id);
  const links = FILES.filter((f) => existsSync(join(folder, f))).map((f) => `<a href="${esc(relative(dirname(out), join(folder, f)))}">${f.replace(".md", "")}</a>`);
  if (r.cv_pdf && existsSync(join(dir, "..", r.cv_pdf))) links.unshift(`<a href="${esc(relative(dirname(out), join(dir, "..", r.cv_pdf)))}">CV</a>`);
  const due = r.next_action_at && day(r.next_action_at) <= today && !["rejected", "discarded", "offer"].includes(r.status);
  const interview = r.interview?.at ? `<div class="meta">🗓 ${esc(day(r.interview.at))}${r.interview.with ? ` · ${esc(r.interview.with)}` : ""}</div>` : "";
  return `<article class="card${due ? " due" : ""}">
    <div class="top"><span class="score">${r.score ?? "–"}</span>${r.url ? `<a class="title" href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.role)}</a>` : `<span class="title">${esc(r.role)}</span>`}</div>
    <div class="company">${esc(r.company)}</div>
    <div class="meta">${esc(r.location ?? "")}</div>
    ${interview}
    ${r.next_action_at && !["rejected", "discarded"].includes(r.status) ? `<div class="meta">${due ? "⏰ follow-up due" : "next"} ${esc(day(r.next_action_at))}</div>` : ""}
    ${r.score_reason ? `<p class="reason">${esc(r.score_reason)}</p>` : ""}
    ${links.length ? `<div class="links">${links.join(" · ")}</div>` : ""}
  </article>`;
};

const counts = Object.fromEntries(COLUMNS.map(([s]) => [s, rows.filter((r) => r.status === s).length]));
const columns = COLUMNS.filter(([s]) => counts[s] || !["approved", "replied", "offer"].includes(s)).map(([s, label]) => {
  const items = rows.filter((r) => r.status === s).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  return `<section class="col col-${s}"><h2>${label} <span>${items.length}</span></h2>${items.map(card).join("") || '<p class="empty">—</p>'}</section>`;
}).join("");

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Job search pipeline</title><style>
:root{--bg:#f6f6f4;--panel:#fff;--ink:#1d1d1b;--muted:#6b6b66;--line:#e3e2dd;--accent:#2f5d50;--due:#b4541a}
@media (prefers-color-scheme:dark){:root{--bg:#161615;--panel:#21211f;--ink:#ecebe6;--muted:#a3a29b;--line:#34332f;--accent:#7fb8a4;--due:#f0a36b}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
header{padding:20px 16px 8px}h1{margin:0;font-size:20px}header p{margin:4px 0 0;color:var(--muted)}
.board{display:flex;gap:12px;overflow-x:auto;padding:12px 16px 24px;align-items:flex-start}
.col{flex:0 0 260px;background:transparent}.col h2{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin:0 0 8px;display:flex;justify-content:space-between}
.card{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px}
.card.due{border-color:var(--due)}.top{display:flex;gap:8px;align-items:baseline}
.score{font-variant-numeric:tabular-nums;font-weight:700;color:var(--accent);min-width:24px}
.title{font-weight:600;color:var(--ink);text-decoration:none}.title:hover{text-decoration:underline}
.company{margin-top:2px}.meta{color:var(--muted);font-size:12px;margin-top:2px}.card.due .meta{color:var(--due)}
.reason{color:var(--muted);font-size:12px;margin:6px 0 0}.links{margin-top:6px;font-size:12px}.links a{color:var(--accent)}
.empty{color:var(--muted)}.col-rejected .card,.col-discarded .card{opacity:.7}
</style></head><body>
<header><h1>Job search pipeline</h1><p>${rows.length} opportunities · generated ${new Date().toLocaleString()} from tracker/opportunities.jsonl</p></header>
<main class="board">${columns}</main></body></html>`;

writeFileSync(out, html);
console.log(`OK → ${out}`);
