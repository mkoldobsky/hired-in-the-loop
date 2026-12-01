---
name: doctor
description: Checks the setup (Node, Chrome, CV data, search profile, tracker, Gmail/Calendar connectors, browser tool) and says exactly what's missing and how to fix it. Use for "doctor", "check my setup", "is everything ready?", "why isn't X working?", or on a first run.
---

# doctor

1. Run `node doctor.mjs` and keep its output.
2. Check the Claude connectors without changing anything:
   - **Gmail**: one read-only search (e.g. `newer_than:1d`, page size 1). Works / not connected.
   - **Google Calendar**: list calendars. Works / not connected.
   - **Browser tool** (e.g. Claude in Chrome): list tabs. Works / not available.
   None of them is required: without Gmail there are no alerts or inbox; without Calendar, no slot proposals; without a browser, `job-apply` prepares the package and the user applies.
3. Reply with one table: item, status (✓ / ✗ / optional), and the fix in one line. Required items first.
4. If everything required is ✓, suggest the next step: a first `job-scout` by hand.
5. Don't fix things without asking (no installs, no editing their files); offer the command.
