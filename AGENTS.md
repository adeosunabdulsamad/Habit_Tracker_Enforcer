# AGENTS.md

## What this is

**Habit Enforcer** — a Vite + React 19 + TypeScript SPA on an AWS Amplify Gen 3 backend (managed
Postgres + email/password auth), built for the AWS Amplify Your Ideas hackathon (category:
`#daily-life-enhancement`). The product is a habit tracker with contract stakes and a full-app
lockdown when unresolved breaches exceed the user's enforcement level.

## Commands

```bash
aws amplifygen3 local run        # Docker + Postgres + auth + Vite; the only dev server to start
npm test                         # Vitest domain-logic tests (src/lib/*.test.ts)
npm run typecheck                # tsc --noEmit
npm run build                    # typecheck + Vite production build into dist/
aws amplifygen3 deploy           # preview deploy (production needs the user's explicit yes)
```

Preview deploys must target the `redesign` branch (`--branch-arn`, or a Git push to `redesign`); a
plain `aws amplifygen3 deploy` targets the legacy `source-upload` branch and switches the preview
backend. See **Deployment facts** below.

- Docker Desktop must be running; `local run` fails with `container_runtime_not_found` otherwise.
- `local run` trusts the dev-server origin and injects `AMPLIFY_BACKEND_URL` /
  `AMPLIFY_BACKEND_PUBLISHABLE_KEY`. Do not start Vite separately or hard-code the backend URL.
- `local run` must be restarted after editing `amplify.jsonc` `backend.auth` (read only at boot) or
  after adding `VITE_GOOGLE_CLIENT_ID` to `.env.local`.

## Backend rules

- Schema changes are **new files** in `migrations/` via
  `aws amplifygen3 local migration create --description "..."`, then `local migration apply`.
  Never edit an applied migration (`checksum_mismatch`).
- All app tables live in `public`. Every table is owner-only RLS; check-in, strike, and
  `calendar_links` insert policies also require the referenced habit to belong to `auth.uid()`.
  `calendar_links` update also requires habit ownership so a link cannot be moved to another
  user's habit. Never weaken this with `USING (true)`, disabled RLS, or a `SECURITY DEFINER`
  shortcut.
- `amplify.jsonc` must keep `spa_fallback: "/index.html"`; `local init` / `local backend add` drop it
  when they rewrite the file, so restore it.
- Never commit `.secrets/`, `amplify.local.json`, `.amplify/`, or `dist/`.

## Architecture

- `src/lib/enforcement.ts` — pure, unit-tested logic: schedules, missed dates, streaks, keep rate,
  integrity, heatmap, lockdown state. Change rules here first, then mirror them in UI copy.
- `src/lib/api.ts` — all Data API access. `reconcile()` creates strikes for past scheduled days
  without a check-in and closes strikes that now have a check-in; the unique `(habit_id, missed_date)`
  constraint makes it idempotent. No cron or background worker exists.
- `src/state/AppData.tsx` — session, profile bootstrap, snapshot loading, and every mutation. Actions
  call the API then `refresh()`, so the database remains the source of truth.
- `src/lib/calendarEvent.ts` — pure RRULE/event builder (09:00–09:30 local, 10-minute popup reminder,
  stable event IDs). Tested by `src/lib/calendarEvent.test.ts` for every schedule type.
- `src/lib/googleCalendar.ts` — Google Identity Services token client (only
  `calendar.events` scope) and Calendar v3 REST calls. The token lives only in module memory; never
  write it to storage or the database. Mutations treat Google failures as non-blocking and surface a
  Retry banner. `calendar_links` maps each habit to one Google event; sync is idempotent.
- Integrity is **derived** from check-ins and strikes, never stored. `+10` per on-time done, `0` for a
  late log, half stake for a planned skip, full stake per breach.
- Dates are local `YYYY-MM-DD` strings (`src/lib/dates.ts`), never UTC instants.
- Demo mode (`enterDemo` + `seedDemoData`) creates a real account and seeds two unresolved breaches so
  the Strict contract opens in lockdown. Keep the demo seed in sync with schema changes.

## Deployment facts

- Amplify app `habit-enforcer` in `us-east-1`, account `026090525382`.
- Preview: https://preview-nhyo--habit-enforcer.amplify.app (environment `preview`, active backend
  branch `redesign`, backend `https://redesign-s3id--habit-enforcer.backend.amplify.app`). The legacy
  `source-upload` branch still exists with a separate database and users. A plain
  `aws amplifygen3 deploy` targets `source-upload` and switches the preview alias, making `redesign`
  accounts appear missing. Deploy preview with a Git push to `redesign` or pass the `redesign` branch
  ARN:
  `aws amplifygen3 deploy --branch-arn arn:aws:amplifygen3:us-east-1:026090525382:app/habit-enforcer/environment/preview/branch/redesign`.
- Production: https://habit-enforcer.amplify.app (environment `production`, branch `production`,
  backend `https://habit-enforcer.backend.amplify.app`) is live on the old `main` build. A new
  production deploy needs the user's explicit yes before `aws amplifygen3 deploy -e production`.
- GitHub: https://github.com/adeosunabdulsamad/Habit_Tracker_Enforcer (public, `main`).
- The deployed build has `AMPLIFY_BACKEND_URL` / `AMPLIFY_BACKEND_PUBLISHABLE_KEY` injected by
  Amplify at build time; never hard-code them.
- The Google Calendar integration is **deployed to preview** (deployment `eug8zxjde6`, branch
  `redesign`). `VITE_GOOGLE_CLIENT_ID` is set in `preview`, and the client ID is present in the
  deployed bundle. Production still needs the variable plus the production origin in the Google OAuth
  client's authorized JavaScript origins. The client ID is public; there is no client secret.
- Real Google OAuth consent and live Calendar API calls have **not** been verified on preview; the
  Settings card was checked with a throwaway account. Confirm the preview origin is listed in the
  Google OAuth client before testing Connect.
- `.amplifyignore` keeps `docs/` (the large screenshot folder) out of CLI source uploads. Keep it;
  the docs remain in the repository.
- Local RLS was verified with two accounts: cross-user reads return zero rows and cross-user
  check-in/strike inserts are refused. `calendar_links` was also verified after its migration:
  cross-user reads return zero rows, cross-user inserts/updates/deletes are refused, and the unique
  `habit_id` constraint holds. Re-run that check after any policy change.

## Submission checklist

Live public URL, GitHub repo with README, demo video under 3 minutes, 500+ word Builder Center
article, proof the Amplify skill was used, and the `#daily-life-enhancement` tag. Drafts:
`docs/ARTICLE.md`, `docs/DEMO_SCRIPT.md`.
