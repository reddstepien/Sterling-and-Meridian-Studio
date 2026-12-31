# Sterling: status against the master build brief (31 December 2026)

Fallback copy made before this work: Downloads\Sterling-backup-31-Dec (no .env, no see-through runtime).

## Checked against the real files (brief section 5.1 was written from an older copy)
sterling.ps1, overlay/main.js, preload.js, package.json, icon.png, sterling.ico and the /pc, /files,
/upload and /telegram routes are all present.

## Done and tested here (simulated hands, stand-in AI programs, no Windows PC)
- In-app confirmation replaces browser boxes and the confirm bypass in tracking
- Pinch near-miss cannot press Delete; drag released on blur, hidden window or closed screen; pinch report
- Failed saves shown; backup import validated and previewed
- History for repeating tasks and focus sessions
- Context sent to the AI is filtered by question
- Telegram: sent only on success, retried, no automatic calls, re-pairs if the username changes, clearer errors
- Job stop closes the AI program

## Not tested
Real camera and hands, real Claude/ChatGPT answers, Telegram delivery, Windows launch of these changes.
Your pinch-drag problem has NOT been reproduced: all simulated drags work. It needs a pinch report from your camera.

## Added in the second pass (31 December)
- Meridian: per lead drafts (first message, follow-up, proposal), your own price, "I sent" buttons, delivery list, history
- Money: between-accounts and own-money types left out of income; bill months kept; bank line for a paid bill not counted twice
- Memory keeps earlier wording of a correction (shown on hover)
- Weather home town; waiting questions shown and removable (up to 3)
- Training, study, faith, barbering and creative logs, never sent to the AI
- Ordinary questions now filter private notes too (the first pass only did this for team answers and jobs)
- Single instance was already handled by sterling.ps1; earlier listing as missing was wrong

## Not started
- Versioned datastore and migration
- Typed tool registry and capability status for each connector
- Deeper study, fitness, faith and creative tools (only logs so far)
- Full visual review against sections 29 to 34

## Personal details
The brief says age 17; you said 18 on 30-31 December and chose 18. No profile from the brief was imported.

## Next
1. Try a real lead: draft, then mark what you actually sent.
2. Run a pinch report on your camera after a drag goes wrong.
3. Then: versioned datastore with migration.
