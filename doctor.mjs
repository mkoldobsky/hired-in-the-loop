#!/usr/bin/env node
// Setup check: tells you what's ready and what's missing, with the command to fix it.
// Usage: node doctor.mjs   (the "doctor" skill runs this and also checks the Claude connectors)
import { existsSync, accessSync, constants, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const at = (...p) => join(root, ...p);
const results = [];
const check = (level, name, ok, fix) => results.push({ level, name, ok, fix });

// Node
const major = Number(process.versions.node.split(".")[0]);
check("required", `Node.js ${process.versions.node}`, major >= 18, "Install Node.js 18 or newer: https://nodejs.org");

// Chrome (for PDFs)
const chromeCandidates = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"].filter(Boolean);
const chrome = chromeCandidates.find((p) => existsSync(p));
const defaultMac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
check("required", `Chrome for PDFs${chrome ? ` (${chrome})` : ""}`, !!chrome, "Install Google Chrome, or set CHROME_PATH to a Chrome/Chromium binary.");
if (chrome && chrome !== defaultMac && !process.env.CHROME_PATH) check("required", "CHROME_PATH set (Chrome isn't in the default macOS location)", false, `export CHROME_PATH="${chrome}"`);

// Your data
const master = at("cv", "master.json");
check("required", "cv/master.json (your CV as data)", existsSync(master), 'In Claude Code, say "import my CV" (cv-import skill), or copy cv/master.example.json.');
if (existsSync(master)) {
  const v = spawnSync(process.execPath, [at("cv", "validate.mjs"), master], { encoding: "utf8" });
  check("required", "cv/master.json is valid", v.status === 0, `Run: node cv/validate.mjs  →  ${(v.stdout.match(/✗ .*/g) ?? []).slice(0, 3).join(" | ")}`);
}
const profile = at("config", "search-profile.json");
check("required", "config/search-profile.json (what you're looking for)", existsSync(profile), "cp config/search-profile.example.json config/search-profile.json, then edit roles, markets and dealbreakers.");
if (existsSync(profile)) {
  try {
    const p = JSON.parse(readFileSync(profile, "utf8"));
    const example = at("config", "search-profile.example.json");
    const same = existsSync(example) && readFileSync(profile, "utf8") === readFileSync(example, "utf8");
    check("recommended", "search profile edited (not the example as-is)", !same, "Edit config/search-profile.json: target roles, markets, dealbreakers.");
    check("required", "search profile has roles and a score threshold", !!(p.roles?.primary?.length && p.score_threshold_tailor), "Add roles.primary and score_threshold_tailor.");
  } catch (e) { check("required", "search profile is valid JSON", false, e.message); }
}

// Tracker
const trackerDir = process.env.TRACKER_DIR || at("tracker");
let writable = true; try { accessSync(trackerDir, constants.W_OK); } catch { writable = false; }
check("required", "tracker folder is writable", writable, `Check permissions of ${trackerDir}.`);

// Optional pieces
check("recommended", "story bank (cv/stories.json)", existsSync(at("cv", "stories.json")), "Optional: created by interview-debrief after your first interview.");

const icon = (r) => (r.ok ? "✓" : r.level === "required" ? "✗" : "!");
console.log("hired-in-the-loop doctor\n");
for (const r of results) console.log(`${icon(r)} ${r.name}${r.ok ? "" : `\n    → ${r.fix}`}`);
console.log("\nNot checked here (the doctor skill checks them inside Claude Code): Gmail and Google Calendar connectors, browser tool.");
const missing = results.filter((r) => !r.ok && r.level === "required").length;
console.log(missing ? `\n${missing} required item(s) missing.` : "\nReady. Next: ask Claude Code for a scout.");
process.exit(missing ? 1 : 0);
