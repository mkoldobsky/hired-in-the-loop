---
name: offer-compare
description: Compares job offers side by side against the user's own criteria (compensation, scope, team, growth, risk, work mode) and lists what to clarify or negotiate. Use when there are two or more offers, or one offer to weigh against staying in the search ("compare the offers", "should I take X?").
---

# offer-compare

The decision is the user's. The agent organizes facts and asks the questions that are easy to forget.

## Steps
1. Gather each `offer` in the tracker (and any finalists the user names): `applications/<id>/emails.md`, `debrief.md`, `prep.md`, and the offer itself (email/PDF the user shares).
2. Criteria: `offer_criteria` in `config/search-profile.json` (weights 1–5). If it's missing, ask the user to rank 5–7 criteria first and save them there.
3. Write `applications/offers-<YYYY-MM-DD>.md`:
   - A table: one row per criterion, one column per offer, with the **stated** fact (currency, gross/net, period, equity details, start date…). Unknown → "?" and it goes to the questions list. Don't estimate compensation the offer doesn't state.
   - Weighted score per offer, shown as a sum the user can recompute, plus one line on what the score misses.
   - Questions to clarify before deciding (benefits, equity terms, vesting, notice periods, remote policy, reporting line, budget/headcount).
   - Negotiation points: only those backed by the user's real alternatives and stated priorities. No personalized financial or tax advice; suggest a professional for that.
4. Deadlines: put each offer's response date in `next_action_at`.
5. Never accept, decline or counter on the user's behalf. Replies are Gmail drafts with their OK.
