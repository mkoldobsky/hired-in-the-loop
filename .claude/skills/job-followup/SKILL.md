---
name: job-followup
description: Drafts follow-ups for applications that got no reply (Gmail drafts or a LinkedIn message for the user to send) when their next_action_at is due, and reschedules them. Use for "follow-ups", "who should I chase?", or in the scheduled inbox run.
---

# job-followup

Goal: no application goes silent by accident. The agent drafts; **the user sends**.

## Steps
1. `node tracker/tracker.mjs due`. Nothing due → say so in one line and stop.
2. For each due opportunity, read `applications/<id>/emails.md`, `job.md` and the tracker history. Check Gmail for any reply since the last action (`newer_than:30d ("<Company>")`): if there is one, this isn't a follow-up; hand it to `job-inbox` and skip.
3. Decide the channel, in this order:
   - **A person already wrote to the user** (recruiter, hiring manager) → reply in that Gmail thread as a **draft** (`create_draft`).
   - **A known contact without a thread** (a name/email in `emails.md` or given by the user) → new Gmail **draft** to that address.
   - **Only an ATS form** (no person, no address) → don't guess emails. Write the message in `applications/<id>/followup.md` as text the user can send on LinkedIn to the recruiter or hiring manager if they find one, and say so.
4. Content (posting's language, 60–110 words): the role and when they applied; one concrete reason they fit, with a real fact from `master.json` (run `node cv/verify.mjs` mentally: no new numbers, titles or skills); a short, easy question ("is the role still open?", "is there a next step I can prepare for?"). No guilt, no "just checking in", no attachments unless the user asks.
5. Record it:
   - `emails.md`: date, channel, draft summary, "waiting for user OK".
   - `node tracker/tracker.mjs set <id> '{"followups":<n+1>,"next_action_at":"<+7 days>","note":"follow-up #<n+1> drafted"}'`.
   - After **2** follow-ups without a reply, don't draft a third: propose closing it (`discarded` with `discard_reason: "no reply"`) and let the user decide.
6. Summary for the user: one line per follow-up (company, channel, where the draft is). **Never send**: each draft needs its own explicit OK, as in rule 2.
