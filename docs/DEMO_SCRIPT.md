# Demo video script (under 3 minutes)

Record at 1440×900 or larger, browser zoom 100%, no personal email visible. Say the competition
name out loud. Put `#AWSAmplifyCompetition` at the start of the video description.

## 0:00–0:18 — Hook

**Screen:** the auth page, hero headline visible.

**Voiceover:** "This is a habit tracker that will lock you out. It's called Habit Enforcer, and it
was built for the AWS Amplify Your Ideas hackathon. Most trackers let you quietly abandon a habit.
This one keeps a ledger — and when you fall too far behind, it takes the app away."

## 0:18–0:45 — The lockdown

**Action:** click **Enter the demo**. The lockdown screen appears with two open breaches.

**Voiceover:** "The demo account starts with two unresolved breaches under a Strict contract. Strict
tolerates one, so the Enforcer has sealed the dashboard, the commitments, and the settings. There is
no dismiss button. The only exit is to serve a penance or log the work late."

**Point at:** the breach list, the enforcement explanation, the penance grid.

## 0:45–1:15 — Serve a penance

**Action:** choose "20 push-ups", type "Did them before coffee", click **Serve penance**.

**Voiceover:** "I pick a consequence, write a receipt, and serve it. One breach closes. The app
unlocks because the record is back inside the tolerance. The points are not refunded — a breach
happened, and the ledger keeps it."

**Screen:** dashboard appears.

## 1:15–1:50 — The daily loop

**Action:** on the dashboard, mark "Morning run" done. Show the integrity number and streak update.
Open the heatmap and the breach ledger preview.

**Voiceover:** "This is the daily loop. Each commitment has a schedule and a stake. Checking in earns
ten integrity and extends the streak. A planned skip needs a written reason and costs half the stake.
A missed day becomes a dated breach and costs the full stake. Integrity is derived from the record,
so the score is auditable."

## 1:50–2:15 — Sign a new commitment

**Action:** go to **Commitments → New commitment**. Name it "No phone before 9am", pick an icon,
choose Weekdays, set the stake to 20, sign it. Show it on the dashboard.

**Voiceover:** "New commitments take seconds: name, icon, schedule, stake. The terms are yours. The
enforcement is not negotiable."

## 2:15–2:35 — The ledger

**Action:** open **Ledger**. Show the stats and the remaining open breach. Click **Log it late** on it.

**Voiceover:** "The ledger is the single source of truth. Every breach is dated and priced. If you
actually did the work but forgot to log it, you can log it late — the breach closes, but the late
entry stays visible."

## 2:35–2:55 — Under the hood

**Screen:** quick cut to the code or a slide with the stack.

**Voiceover:** "Under the hood: React and TypeScript on AWS Amplify Gen 3, with an Amplify-managed
Postgres backend and email/password sign-in. Every table is protected by owner-only row-level
security. The enforcement engine is pure TypeScript with unit tests, and the app reconciles missed
days on load — no cron job, no background worker. Commitments can also mirror to Google Calendar,
with the access token held only in memory."

## 2:55–3:00 — Close

**Screen:** dashboard or logo.

**Voiceover:** "Habit Enforcer. The habit tracker with teeth. Built with the Amplify skill in the AWS
Agent Toolkit. Category: daily life enhancement."

## Checklist before uploading

- [ ] Under 3 minutes.
- [ ] Competition named out loud.
- [ ] Live URL visible in the address bar.
- [ ] No personal data, emails, or keys on screen.
- [ ] Description starts with `#AWSAmplifyCompetition`.
- [ ] Link the repo and the live app in the description.
