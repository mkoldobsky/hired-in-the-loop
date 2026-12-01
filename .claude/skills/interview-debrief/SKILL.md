---
name: interview-debrief
description: After an interview, asks the user what happened, writes a debrief, drafts the thank-you note, and saves the answers that worked to a reusable story bank (cv/stories.json). Use for "debrief", "the interview with X just ended", "how did it go", or when an interview's date has passed with no debrief.
---

# interview-debrief

Memory fades within hours, so run this the same day. The user talks; the agent structures. Nothing is sent without the user's OK.

## 1. Ask (in the user's language, short rounds of 3–4 questions, "skip" is fine)
- Who was there (names, roles) and how long it lasted.
- What they asked: the questions they remember, roughly in order.
- Which answers felt strong, and which felt weak or incomplete.
- What they said about the role, team, problems, timeline and next steps.
- Signals: interest, concerns or objections they raised.
- Anything the user promised to send (portfolio, references, a follow-up note).

## 2. Write `applications/<id>/debrief.md`
Date, interviewers, questions → how the user answered (their words, summarized) → what to improve, new info about the role, next steps and dates, open questions for the next round. Don't fill in what the user didn't say.

## 3. Story bank: `cv/stories.json`
For each answer the user felt was strong, add or update a story (create the file from `cv/stories.example.json` if it doesn't exist):
```json
{ "id": "short-slug", "title": "one line", "themes": ["leadership", "incident"],
  "situation": "...", "task": "...", "action": "...", "result": "...",
  "sources": ["<master experience id>"], "used_in": ["<opportunity id>"], "worked": true, "notes": "what landed / what to tighten" }
```
- **Facts only from `master.json` and what the user said.** Every number in `result` must be in master; if the user gave a new number in the debrief, ask whether to add it to master first (with `cv-import`'s rules), don't put it only in the story.
- One story per real situation. Don't merge two projects into one story.
- Weak answers: if there was a better real story for that question, note it in `notes` of that story; if no story exists, write `[TO FILL]` in the debrief, don't invent one.

## 4. Thank-you note
Draft it in the interview's language (80–130 words): thank them for the time, one specific thing from the conversation, one line that answers a concern they raised (with a real fact), and anything the user promised to send. **Gmail draft** to the interviewer or recruiter if their email is known; otherwise put the text in `debrief.md` for the user. Never send.

## 5. Tracker
- `node tracker/tracker.mjs set <id> '{"interviews":[...previous, {"at":"<ISO>","with":"...","debrief":"applications/<id>/debrief.md"}],"next_action_at":"<the date they said, or +5 business days>","note":"debrief done"}'`
- If they gave a next step with a date, use it for `next_action_at`; `job-followup` will pick it up if it slips.

## 6. Tell the user
Three lines: what went well, what to improve before the next round, what's waiting for their OK (thank-you draft). Offer to update `prep.md` for the next round.
