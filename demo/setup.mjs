#!/usr/bin/env node
// Demo mode: builds demo-workspace/, a copy of the system with a fictional candidate and a pre-filled tracker,
// so you can see the whole flow in two minutes without your own CV or any connector.
//
//   node demo/setup.mjs            → create (or reset) demo-workspace/
//   cd demo-workspace && claude    → then try: "status", "show the approval queue", "explain the Northwind fit"
//
// Your own files are never touched: everything lives in demo-workspace/ (git-ignored). Delete it when done.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ws = resolve(root, process.env.DEMO_DIR || "demo-workspace");
const fx = join(root, "demo", "fixtures");
const copy = (from, to = from) => { if (existsSync(join(root, from))) cpSync(join(root, from), join(ws, to), { recursive: true }); };

rmSync(ws, { recursive: true, force: true });
mkdirSync(ws);
for (const p of [".claude/skills", "cv", "config", "sources", "tracker/tracker.mjs", "docs", "doctor.mjs", "README.md"]) copy(p);
// Drop any personal files that might have been copied with the folders.
for (const p of ["cv/master.json", "cv/stories.json", "cv/questions.md", "cv/source", "config/search-profile.json", "sources/candidates.json", "sources/seen.json"]) rmSync(join(ws, p), { recursive: true, force: true });
cpSync(join(root, "cv/master.example.json"), join(ws, "cv/master.json"));
cpSync(join(root, "config/search-profile.example.json"), join(ws, "config/search-profile.json"));
cpSync(join(fx, "opportunities.jsonl"), join(ws, "tracker/opportunities.jsonl"));
cpSync(join(fx, "log.md"), join(ws, "tracker/log.md"));
cpSync(join(fx, "applications"), join(ws, "applications"), { recursive: true });

const banner = `> **DEMO WORKSPACE.** Fictional candidate (Alex Rivera) and fictional companies. Use only local files here:
> do not use Gmail, Calendar or the browser, do not apply to anything and do not send messages.
> If the user asks for those, explain what the agent would do in the real setup instead.

`;
writeFileSync(join(ws, "CLAUDE.md"), banner + readFileSync(join(root, "CLAUDE.md"), "utf8"));

// Render the sample CV if Chrome is available; the demo works without it.
const app = "applications/demo-northwind-head-of-platform";
const r = spawnSync(process.execPath, [join(ws, "cv/render.mjs"), join(ws, app, "cv.json"), join(ws, app, "CV_Northwind.pdf")], { encoding: "utf8" });
const pdf = r.status === 0 ? `${app}/CV_Northwind.pdf` : "(not rendered: Chrome not found — set CHROME_PATH)";

console.log(`Demo ready in ${ws}

  Tracker:   6 fictional opportunities in every state (found, drafted, applied, interview, rejected, discarded)
  Sample:    ${app}/  job.md · cv.json · cover.md · fit.md
  PDF:       ${pdf}

Try it without Claude:
  cd ${process.env.DEMO_DIR || "demo-workspace"}
  node tracker/tracker.mjs list
  node tracker/tracker.mjs stats
  open ${pdf.startsWith("(") ? app + "/cv.json" : pdf}

Then with Claude Code, in that folder, ask:
  "how are we doing?"                       → the status agent reads the tracker
  "show me the approval queue"              → what's waiting for your OK
  "explain the fit for Northwind"           → strengths and honest gaps
  "tailor the BluePeak posting"             → watch a CV being built (it will ask for the description first)

When you're convinced: delete demo-workspace/ and run "import my CV" in the main folder.`);
