---
name: job-status
description: Summarizes the state of the job search from the tracker (pipeline by status, pending approvals, upcoming interviews, follow-ups due, recent activity). Use for "how are we doing?", "status", "what's pending".
---

# job-status

1. `node tracker/tracker.mjs stats` and `list`, plus the last ~20 lines of `tracker/log.md`.
2. Reply in the user's language with:
   - Funnel: found / drafted / approved / applied / replied / interview / offer / rejected.
   - Once a week (or when asked "what's working?"): `node tracker/funnel.mjs`. Point out what the numbers suggest (a source or market that never gets replies, a score band that converts better than the threshold assumes) and repeat its warning when there are fewer than ~20 applications. Suggest changes to `search-profile.json`; don't make them.
   - **Waiting on the user**: `drafted` batches to approve, external applications pending, email drafts not sent.
   - Upcoming interviews (date, company, link to `prep.md`).
   - Follow-ups due: `node tracker/tracker.mjs due`. Offer to run `job-followup` for them (it only drafts).
