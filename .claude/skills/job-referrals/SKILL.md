---
name: job-referrals
description: For an approved opportunity, finds up to 3 people worth contacting at that company (hiring manager, the recruiter who posted, a real connection) and drafts a short, specific message for each. The user sends them. Use for "who can I talk to at X?", "find a referral", or after approving a batch for senior roles.
---

# job-referrals

For senior roles a warm introduction often matters more than the cold application. The agent researches and drafts; **the user decides and sends**. Same rules as everything else: drafts only, human pace, no mass messaging.

## When
- Opportunities in `approved` or `applied` with score ≥ the tailor threshold, one company at a time, when the user asks (or offers it after approving a batch). At most ~5 new people per day across all companies.

## 1. Find people (read-only)
In this order, stopping at 3:
1. **The recruiter or hiring team shown on the posting** ("Meet the hiring team" on LinkedIn, or the contact in the posting).
2. **The likely hiring manager**: the role this position reports to (e.g. VP Engineering for a Director), from the company page or public professional profiles.
3. **A real connection**: someone the user already knows there, or who shares a past employer or school from `master.json`. Ask the user: "Do you know anyone at <company>?" before assuming none.
Only public professional information (name, current role, link). No personal data, no contact details that aren't public and professional. If the browser shows a login wall, CAPTCHA or a limit warning, stop and tell the user (rule 3).

## 2. Draft one message per person
In the posting's language. Two versions when it's LinkedIn: a connection note (≤ 300 characters) and a message (60–120 words) for after they accept.
- Why them, in one line (they lead the team, they posted the role, shared past at <company>).
- One concrete, real fact from `master.json` that maps to the role. No new numbers, titles or skills (`cv/verify.mjs` rules).
- A small ask: 15 minutes, or "who's the right person to talk to about this role?". Mention the application only if it's already sent.
- No flattery, no "I'd love to pick your brain", no attachments.

## 3. Record
- `applications/<id>/referrals.md`: each person (name, role, link, why them, path: hiring team / manager / connection) and the drafts, marked "draft, not sent".
- `node tracker/tracker.mjs set <id> '{"referrals":[{"name":"...","role":"...","status":"drafted"}],"note":"referral drafts ready"}'` (keep earlier entries).
- When the user says they sent one, set its `status` to `sent` with the date, and `next_action_at` to +7 days if no other action is sooner; `job-inbox` and `job-followup` pick up replies and silence.

## 4. Tell the user
One line per person (name, role, why) and where the drafts are. **Never connect, follow or send a message without the user's explicit OK for that person.** If they'd rather send it themselves, that's the default.
