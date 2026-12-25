# Habit Enforcer

**The habit tracker with teeth.** Sign a contract, put integrity on the line, and face a lockdown
when you fall behind.

> Built for the [AWS Amplify Your Ideas](https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas)
> hackathon · Category: **#daily-life-enhancement**

- **Live app (preview):** https://habit-enforcer.amplify.app/
- **Source:** https://github.com/adeosunabdulsamad/Habit_Tracker_Enforcer
- **Demo video:** `docs/#AWSAmplifyCompetition Habit Enforcer.mp4` [Video link](https://github.com/adeosunabdulsamad/Habit_Tracker_Enforcer/blob/main/docs/%23AWSAmplifyCompetition%20Habit%20Enforcer.mp4)
- **Build article:** `docs/ARTICLE.md` [article link](https://github.com/adeosunabdulsamad/Habit_Tracker_Enforcer/blob/main/docs/ARTICLE.md)

![Dashboard](docs/screenshot-dashboard.png)

## Why it exists 

Most habit trackers are polite. They show an empty square, a gentle streak counter, and let you
quietly abandon the thing you said mattered. Habit Enforcer treats a commitment like a contract:

1. **You set the terms.** Every commitment has a schedule, an icon, and a stake.
2. **The record is derived, not remembered.** Check-ins earn +10 integrity. A planned skip costs
   half the stake. A missed scheduled day becomes a dated breach and costs the full stake.
3. **The Enforcer has teeth.** Unresolved breaches accumulate. Cross your enforcement level's
   tolerance and the entire app locks — dashboard, habits, and settings — until you serve a penance
   or log the work late. There is no dismiss button.

Three enforcement levels change the pressure: **Gentle** tolerates two unresolved breaches,
**Strict** tolerates one, and **Brutal** locks on the first.

## Try it in 30 seconds

Open the live app and choose **Enter the demo**. It creates a real, private account preloaded with a
streak, a planned skip, and two unresolved breaches — enough to trigger the Enforcer immediately.
Serve one penance to get inside. No email is sent.

## Design

The interface uses a warm paper canvas, a single forest-green accent, DM Sans with IBM Plex Mono,
and restrained danger styling for breaches. The full design system, screen-by-screen notes, backend
model, and current screenshots are in [`docs/DESIGN.md`](docs/DESIGN.md).

## How it works

- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS v4, client-side routing with a SPA
  fallback.
- **Backend:** AWS Amplify Gen 3 managed Postgres with email/password sign-in.
- **Data:** five tables (`profiles`, `habits`, `checkins`, `strikes`, `calendar_links`), all protected
  by row-level security. Every policy is owner-only, and check-in/strike/calendar-link
  inserts additionally verify that the referenced habit belongs to the caller.
- **Enforcement:** pure TypeScript functions in `src/lib/enforcement.ts` compute streaks, keep
  rates, integrity, heatmaps, and lockdown state. They are unit-tested with Vitest.
- **Reconciliation:** on load, the client finds past scheduled days without a check-in, inserts
  missing strikes (idempotent thanks to a unique constraint), and closes strikes that have since
  been logged. No cron or background worker is needed.
- **Google Calendar:** an optional Google Identity Services connection mirrors active commitments
  as recurring calendar events. See [Google Calendar integration](#google-calendar-integration).

### Data model

| Table | Purpose |
| --- | --- |
| `profiles` | Display name and enforcement level, one row per user |
| `habits` | Name, icon, legacy color token, weekday schedule, stake, start date, archive date |
| `checkins` | One row per habit per date: `done` or `skipped` (with a required reason) |
| `strikes` | One row per missed scheduled date, with stake, resolution and receipt |
| `calendar_links` | The Google event ID and calendar ID for each linked habit (one row per habit) |

Integrity is always recomputed from check-ins and strikes, so the score can be audited rather than
trusted.

## Google Calendar integration

Habit Enforcer can mirror active commitments into the user's Google Calendar. The integration is
optional: the habit tracker keeps working when it is not connected.

### Google Cloud setup

1. In the [Google Cloud Console](https://console.cloud.google.com/), create or select a project and
   enable the **Google Calendar API**.
2. Configure the OAuth consent screen. Add the scope
   `https://www.googleapis.com/auth/calendar.events` (the only scope the app requests). While the
   consent screen is in **Testing**, add the Google account you will connect with as a test user;
   `calendar.events` is a sensitive scope, so public use may require Google verification.
3. Create an **OAuth 2.0 Client ID** of type **Web application**. Add every origin that serves the
   app to **Authorized JavaScript origins**, for example:
   - `http://localhost:5173`
   - `https://preview-nhyo--habit-enforcer.amplify.app`
   - `https://habit-enforcer.amplify.app`
4. No client secret is used and no redirect URI is required by the Google Identity Services token
   client. Never put a client secret in this project.

### Configure the client ID

The client ID is public configuration, not a secret. Vite reads it at build time as
`VITE_GOOGLE_CLIENT_ID`.

For local development, create a gitignored `.env.local` in the project root:

```bash
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

Restart `aws amplifygen3 local run` after adding or changing the variable so the dev server picks
it up. For a cloud environment, set the variable in Amplify before deploying:

```bash
aws amplifygen3 var set VITE_GOOGLE_CLIENT_ID your-client-id.apps.googleusercontent.com \
  --env preview --env production
```

The same value is injected into `npm run build`. A missing value hides the Google Calendar
integration in Settings; the rest of the app works unchanged.

### What the integration does

- **Connect:** Settings → **Connect Google Calendar** opens the Google Identity Services token
  popup and requests only `https://www.googleapis.com/auth/calendar.events`. A successful connection
  runs **Sync all habits** automatically.
- **Token handling:** the access token is held only in JavaScript memory. It is never written to
  `localStorage`, `sessionStorage`, or the database. Because of that, reloading the page disconnects
  the current tab; reconnect to resume syncing. Google grants are revoked by **Disconnect**.
- **Events:** each active commitment becomes a recurring event in the user's primary calendar,
  starting at 09:00 and ending at 09:30 in the browser's local time zone, with one popup reminder
  10 minutes before. Every-day schedules use `RRULE:FREQ=DAILY`; other schedules use a weekly
  `BYDAY` rule. (Habits do not currently have a time-of-day field, so the window is fixed.)
- **Create, edit, archive, delete:** a new habit creates its event, edits update it, and archiving or
  deleting removes it. Deleting a habit that was unlinked while disconnected queues the event
  removal until the next connection.
- **Sync all habits:** idempotently updates existing linked events, creates missing ones, removes
  events for archived/missing habits, and finishes any queued event deletions. It never creates a
  duplicate for the same habit: the database enforces one `calendar_links` row per habit and the
  app uses a stable Google event ID for recovery.
- **Failures:** a Google API problem never blocks the habit save. The app keeps the local change and
  shows a non-blocking banner with **Retry** (or **Reconnect & retry** when the access token has
  expired). The next successful sync converges the calendar.
- **Disconnect:** the token is revoked. By default existing Google events stay in the calendar and
  their link rows are kept, so a later reconnect can update them without duplicates. Choosing
  **Remove all events** deletes every linked event before revoking and disconnecting.

The `calendar_links` table is owner-only under RLS, and its insert/update policies require the
referenced habit to belong to `auth.uid()`, mirroring the check-in policies.

## Built with the AWS Agent Toolkit Amplify skill

The app was scaffolded, developed, and deployed with the **aws-amplify** skill installed in the AWS
Agent Toolkit. The skill drove the Gen 3 workflow end to end:

```bash
aws amplifygen3 local init --type fullstack --app habit-enforcer
aws amplifygen3 local migration create --description "create habit enforcer schema"
aws amplifygen3 local migration apply
aws amplifygen3 local run
aws amplifygen3 deploy
```

`AGENTS.md` records the project-specific commands and guardrails for future agent sessions.

## Local development

Prerequisites: Node.js 22.12+, Docker (or Finch), and the latest AWS CLI v2 with `amplifygen3`.

```bash
npm install
aws amplifygen3 local run     # starts Postgres, auth, Mailpit and the Vite dev server
npm test                      # domain-logic unit tests
npm run build                 # typecheck + production build
```

`local run` prints the app URL and the local backend endpoint. Sign-up verification and password
reset emails land in the Mailpit URL printed by `aws amplifygen3 local status`. Use a real-looking
local address such as `you@local.dev`; reserved test domains are refused by the deployed shared
sender, while local mail goes to Mailpit.

Google Calendar is optional locally. Add `VITE_GOOGLE_CLIENT_ID` to `.env.local` (see
[Configure the client ID](#configure-the-client-id)) and restart `local run` before testing it.

### Deploy

```bash
# preview: target the redesign backend branch (also deployed by Git pushes to redesign)
aws amplifygen3 deploy \
  --branch-arn arn:aws:amplifygen3:us-east-1:026090525382:app/habit-enforcer/environment/preview/branch/redesign

# production (only after explicit approval; Git pushes to main also deploy it)
aws amplifygen3 deploy -e production
```

A plain `aws amplifygen3 deploy` targets the legacy `source-upload` preview branch, which has a
separate database and sign-in users; always pass `--branch-arn` for preview to keep accounts on the
canonical `redesign` branch.

The build runs `npm ci && npm run build`; `amplify.jsonc` publishes `dist/` with an SPA fallback.

## Cost

The app is designed to run on the Amplify **free tier**:

- Static hosting and the SPA fallback: free-tier allowance.
- Managed Postgres backend and auth: free-tier allowance (the backend pauses when unused).
- Google Calendar API: free within normal API quotas; the user grants access with their own Google
  account.
- No paid integrations and no background workers.

Expected monthly cost for a demo-scale app: **$0**, assuming traffic stays inside the free-tier
limits. If the backend exceeds its allowance it pauses rather than billing overage.

## License

MIT — see [LICENSE](LICENSE).
