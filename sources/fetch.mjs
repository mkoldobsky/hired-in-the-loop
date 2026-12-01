#!/usr/bin/env node
// Reads public job sources. Read-only, no accounts, no logins:
//   Himalayas, Hacker News "Who is hiring?", RemoteOK, We Work Remotely (RSS), Get on Board (LatAm),
//   and company boards on Greenhouse, Lever, Ashby and Workable.
// It does NOT add anything to the tracker: it leaves candidates in sources/candidates.json for job-scout to review and score.
//
//   node sources/fetch.mjs              → fetch, filter, dedupe and write candidates.json
//   node sources/fetch.mjs --mark-seen  → mark candidates.json entries as seen (run AFTER reviewing them)
//
// Filters live in config/search-profile.json → public_sources (title_pattern, title_exclude_pattern, location_pattern, himalayas_country).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { norm, strip, decode, US_ONLY, regionLocked, isTracked } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, "candidates.json");
const SEEN = join(here, "seen.json");
const read = (p, d) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : d);

if (process.argv.includes("--mark-seen")) {
  const seen = new Set(read(SEEN, []));
  read(OUT, { candidates: [] }).candidates.forEach((c) => seen.add(c.key));
  writeFileSync(SEEN, JSON.stringify([...seen], null, 1));
  console.log(`seen=${seen.size}`);
  process.exit(0);
}

const cfgDir = join(here, "..", "config");
const cfgPath = process.env.SEARCH_PROFILE || (existsSync(join(cfgDir, "search-profile.json")) ? join(cfgDir, "search-profile.json") : join(cfgDir, "search-profile.example.json"));
const cfg = JSON.parse(readFileSync(cfgPath, "utf8")).public_sources;
const trackerPath = join(process.env.TRACKER_DIR || join(here, "..", "tracker"), "opportunities.jsonl");
const tracked = existsSync(trackerPath) ? readFileSync(trackerPath, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const seen = new Set(read(SEEN, []));


// Title filter (which roles you want) and exclusions (other functions that share words with them).
const ROLE = new RegExp(cfg.title_pattern, "i");
const NOT_ROLE = new RegExp(cfg.title_exclude_pattern || "$^", "i");
// Greenhouse/HN locations are free text: they must mention a place you can work from.
const LOC_OK = new RegExp(cfg.location_pattern, "i");

const fetchOk = async (url) => {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; job-feed-check)" }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
};
const get = async (url) => (await fetchOk(url)).json();
const getText = async (url) => (await fetchOk(url)).text();
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");
// Company boards (Greenhouse, Lever, Ashby, Workable): keep the role if the title and the location match your filters.
const keep = (j) => ROLE.test(j.role) && !NOT_ROLE.test(j.role) && LOC_OK.test(j.location ?? "");
const found = [], report = {};
const run = async (name, fn) => {
  try { const n = await fn(); report[name] = { ok: true, read: n }; }
  catch (e) { report[name] = { ok: false, error: String(e.message || e) }; }
};

await run("himalayas", async () => {
  let n = 0;
  const country = cfg.himalayas_country ? `&country=${encodeURIComponent(cfg.himalayas_country)}` : "";
  for (const q of cfg.himalayas_queries ?? []) {
    const d = await get(`https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}${country}`);
    for (const j of d.jobs ?? []) {
      n++;
      if (!ROLE.test(j.title) || NOT_ROLE.test(j.title)) continue;
      found.push({
        key: j.guid, source: "himalayas", company: j.companyName, role: j.title, url: j.applicationLink,
        location: j.locationRestrictions?.length ? j.locationRestrictions.join(", ") : "Remote, no restriction stated",
        salary: j.minSalary ? `${j.currency ?? ""} ${j.minSalary}–${j.maxSalary ?? ""} (${j.salaryPeriod ?? "?"})`.trim() : "",
        posted: j.pubDate ? new Date(j.pubDate * 1000).toISOString().slice(0, 10) : "", description: strip(j.description),
      });
    }
  }
  return n;
});

for (const board of cfg.greenhouse_boards ?? []) {
  await run(`greenhouse:${board}`, async () => {
    const d = await get(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`);
    for (const j of d.jobs ?? []) {
      if (!ROLE.test(j.title) || NOT_ROLE.test(j.title) || !LOC_OK.test(j.location?.name ?? "")) continue;
      found.push({ key: `gh:${board}:${j.id}`, source: "greenhouse", company: j.company_name || board, role: j.title, url: j.absolute_url, location: j.location.name, salary: "", posted: (j.first_published || j.updated_at || "").slice(0, 10), description: strip(j.content) });
    }
    return (d.jobs ?? []).length;
  });
}

for (const co of cfg.lever_companies ?? []) {
  await run(`lever:${co}`, async () => {
    const d = await get(`https://api.lever.co/v0/postings/${co}?mode=json`);
    for (const j of d) {
      const c = { key: `lever:${co}:${j.id}`, source: "lever", company: co, role: j.text, url: j.hostedUrl, location: [j.workplaceType, ...(j.categories?.allLocations ?? [j.categories?.location])].filter(Boolean).join(" · "), salary: j.salaryRange ? `${j.salaryRange.currency ?? ""} ${j.salaryRange.min}–${j.salaryRange.max} (${j.salaryRange.interval ?? "?"})` : "", posted: day(j.createdAt), description: [j.descriptionPlain, ...(j.lists ?? []).map((l) => `${l.text}\n${strip(l.content)}`), j.additionalPlain].filter(Boolean).join("\n\n") };
      if (keep(c)) found.push(c);
    }
    return d.length;
  });
}

for (const org of cfg.ashby_boards ?? []) {
  await run(`ashby:${org}`, async () => {
    const d = await get(`https://api.ashbyhq.com/posting-api/job-board/${org}?includeCompensation=true`);
    for (const j of d.jobs ?? []) {
      if (j.isListed === false) continue;
      const loc = [j.isRemote ? "Remote" : j.workplaceType, j.location, ...(j.secondaryLocations ?? []).map((s) => s.location)].filter(Boolean).join(" · ");
      const c = { key: `ashby:${org}:${j.id}`, source: "ashby", company: org, role: j.title, url: j.jobUrl, location: loc, salary: j.compensation?.compensationTierSummary ?? "", posted: day(j.publishedAt), description: j.descriptionPlain || strip(j.descriptionHtml) };
      if (keep(c)) found.push(c);
    }
    return (d.jobs ?? []).length;
  });
}

for (const acct of cfg.workable_accounts ?? []) {
  await run(`workable:${acct}`, async () => {
    const d = await get(`https://apply.workable.com/api/v1/widget/accounts/${acct}?details=true`);
    for (const j of d.jobs ?? []) {
      const loc = [j.telecommuting === true || j.telecommuting === "True" ? "Remote" : "", j.city, j.state, j.country].filter(Boolean).join(", ");
      const c = { key: `workable:${acct}:${j.shortcode}`, source: "workable", company: d.name || acct, role: j.title, url: j.url, location: loc, salary: "", posted: j.published_on ?? "", description: strip(j.description) };
      if (keep(c)) found.push(c);
    }
    return (d.jobs ?? []).length;
  });
}

// RemoteOK: their API terms ask for a link back and a mention as the source; the posting URL points to remoteok.com.
if (cfg.remoteok) await run("remoteok", async () => {
  const d = (await get("https://remoteok.com/api")).filter((j) => j.id);
  for (const j of d) {
    const c = { key: `remoteok:${j.id}`, source: "remoteok", company: j.company, role: j.position, url: j.url, location: j.location || "Remote, no restriction stated", salary: j.salary_min ? `USD ${j.salary_min}–${j.salary_max} (year)` : "", posted: day(j.date), description: strip(j.description) };
    if (ROLE.test(c.role) && !NOT_ROLE.test(c.role) && !regionLocked(c.location)) found.push(c);
  }
  return d.length;
});

// We Work Remotely: category RSS feeds (e.g. https://weworkremotely.com/categories/remote-management-and-finance-jobs.rss).
for (const feed of cfg.weworkremotely_feeds ?? []) {
  await run(`wwr:${feed.split("/").pop()}`, async () => {
    const xml = await getText(feed);
    const items = xml.split("<item>").slice(1);
    const tag = (s, t) => (s.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) ?? [])[1]?.trim() ?? "";
    for (const it of items) {
      const title = decode(tag(it, "title")), [company, ...rest] = title.split(": ");
      const c = { key: `wwr:${tag(it, "guid") || tag(it, "link")}`, source: "weworkremotely", company, role: rest.join(": ") || title, url: tag(it, "link"), location: tag(it, "region") || "Remote", salary: "", posted: day(tag(it, "pubDate")), description: strip(decode(tag(it, "description"))) };
      if (ROLE.test(c.role) && !NOT_ROLE.test(c.role) && !regionLocked(c.location)) found.push(c);
    }
    return items.length;
  });
}

// Get on Board: Latin American tech job board. Remote modality and countries come from the posting.
for (const q of cfg.getonbrd_queries ?? []) {
  await run(`getonbrd:${q}`, async () => {
    const d = await get(`https://www.getonbrd.com/api/v0/search/jobs?query=${encodeURIComponent(q)}&per_page=50&expand=%5B%22company%22%5D`);
    for (const j of d.data ?? []) {
      const a = j.attributes;
      const loc = `${(a.remote_modality ?? a.modality ?? "").replace(/_/g, " ")}${a.countries?.length ? `: ${a.countries.join(", ")}` : ""}`;
      const c = { key: `getonbrd:${j.id}`, source: "getonbrd", company: a.company?.data?.attributes?.name ?? "", role: a.title, url: j.links?.public_url ?? `https://www.getonbrd.com/jobs/${j.id}`, location: loc, salary: a.min_salary ? `USD ${a.min_salary}–${a.max_salary} (month)` : "", posted: a.published_at ? day(a.published_at * 1000) : "", description: strip([a.description, a.functions, a.desirable, a.benefits].filter(Boolean).join("<p>")) };
      if (keep(c)) found.push(c);
    }
    return (d.data ?? []).length;
  });
}

if (cfg.hackernews !== false) await run("hackernews", async () => {
  const s = await get("https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&hitsPerPage=10");
  const story = s.hits.find((h) => /who is hiring/i.test(h.title));
  if (!story) throw new Error("this month's thread not found");
  const item = await get(`https://hn.algolia.com/api/v1/items/${story.objectID}`);
  for (const c of item.children ?? []) {
    const text = strip(c.text ?? ""); const first = text.split("\n")[0] ?? "";
    // The role must appear as a position (header or a short line in a list of openings), not mentioned in passing.
    const line = text.split("\n").find((l) => l.length < 220 && ROLE.test(l) && !NOT_ROLE.test(l));
    if (!line || !/remote/i.test(text) || US_ONLY.test(text) || !LOC_OK.test(text)) continue;
    found.push({ key: `hn:${c.id}`, source: "hackernews", company: first.split("|")[0].trim().slice(0, 60), role: (line.match(ROLE) ?? [""])[0], url: `https://news.ycombinator.com/item?id=${c.id}`, location: first.slice(0, 200), salary: "", posted: (c.created_at ?? "").slice(0, 10), description: text });
  }
  return (item.children ?? []).length;
});

const uniq = new Map();
let inTracker = 0, alreadySeen = 0;
for (const c of found) {
  const id = norm(c.company) + "|" + norm(c.role);
  if (uniq.has(id)) continue;
  if (isTracked(c, tracked)) { inTracker++; uniq.set(id, null); continue; }
  if (seen.has(c.key)) { alreadySeen++; uniq.set(id, null); continue; }
  uniq.set(id, c);
}
const candidates = [...uniq.values()].filter(Boolean).sort((a, b) => (b.posted || "").localeCompare(a.posted || ""));
writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), report, candidates }, null, 1));
for (const [k, v] of Object.entries(report)) console.log(v.ok ? `OK    ${k}: ${v.read} read` : `ERROR ${k}: ${v.error}`);
console.log(`candidates=${candidates.length} · already in tracker=${inTracker} · already seen=${alreadySeen}`);
for (const c of candidates) console.log(`- [${c.source}] ${c.company} — ${c.role} | ${c.location.slice(0, 80)} | ${c.salary || "n/a"} | ${c.posted}`);
if (Object.values(report).length && Object.values(report).every((v) => !v.ok)) process.exit(1);
