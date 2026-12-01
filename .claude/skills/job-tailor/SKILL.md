---
name: job-tailor
description: Builds a tailored CV (JSON + PDF), cover letter and fit analysis for tracker opportunities in status found with a score above the threshold, and puts them in the approval queue (drafted). Use for "tailor", "build the CVs", or after job-scout.
---

# job-tailor

## Steps (for each `found` opportunity with `score >= score_threshold_tailor`, or the one the user names)
1. Read `applications/<id>/job.md` and `cv/master.json`.
2. Analyze the posting: top 6–8 requirements, keywords (for ATS), company tone, language.
3. Create `applications/<id>/cv.json` from `master.json`:
   - `headline`: align with the job title using roles the user actually held. Never use a title they didn't have.
   - `summary`: rewrite 3–4 lines aimed at what the posting asks for, using facts from master.
   - `experience`/`ventures`: reorder bullets by relevance, cut irrelevant ones; you may rephrase to include keywords **without changing the fact or the metric**.
   - `highlights`: pick the 4 most relevant metrics (from master only).
   - `competencies`: prioritize matches; you may rename to the posting's synonyms only when they are truly equivalent.
   - Target: **2 pages max**.
   - **Forbidden**: adding technologies, achievements, numbers, companies or dates that are not in master. Never use phrases listed in master's `vetoed_phrases` (or vetoed in its `_note`).
4. Render: `node cv/render.mjs applications/<id>/cv.json applications/<id>/CV_<Company>.pdf`, then `node cv/check.mjs applications/<id>`:
   - It fails above 2 pages: cut the least relevant bullets and render again.
   - It prints the posting's keywords the CV covers and misses. For each missing one: if master has that experience in other words, rephrase to use the posting's term; if not, it's a gap for `fit.md`. Never add it without a fact behind it.
5. `applications/<id>/cover.md`: 180–250 words, in the posting's language. Structure: why this company (something concrete from the posting/site) → 2 proofs with real metrics that map to their needs → close with availability. No clichés ("I am writing to express..."). Sign with the user's name.
6. **Verify (blocking):** `node cv/verify.mjs applications/<id>/cv.json --cover applications/<id>/cover.md`.
   - Every ✗ means something is not in master: fix the CV or cover by going back to master's wording. Never "fix" it by adding the fact to master yourself; if you believe it's true, ask the user.
   - Review each ! warning (usually a name) and keep it only if it comes from the posting or master.
   - Don't move on to `drafted` until it passes. Read the CV once more for what the script can't catch: two facts merged into one claim, or an inflated verb ("helped" → "led").
7. `applications/<id>/fit.md`: strong matches, honest gaps and how to address them in an interview, plus the keyword coverage line from `cv/check.mjs`.
8. `node tracker/tracker.mjs set <id> '{"status":"drafted","cv_pdf":"<path>","note":"CV+cover ready"}'`
9. Show the user **the approval queue**: table with score, company, role, market, link and a one-line summary of the angle. Ask which ones they approve. Only with their explicit OK: `set <id> '{"status":"approved"}'`.
   For each one they reject, ask **why** in a few words if they didn't say ("too junior", "on-site", "wrong domain", "sales role") and save it: `set <id> '{"status":"discarded","discard_reason":"<their words>"}'`. The scout learns from these.
