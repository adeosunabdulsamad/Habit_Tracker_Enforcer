# Habit Enforcer

**The habit tracker with teeth.** Sign a contract, put integrity on the line, and face a lockdown
when you fall behind.

> Built for the [AWS Amplify Your Ideas](https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas)
> hackathon · Category: **#daily-life-enhancement**

- **Live app (preview):** https://preview-nhyo--habit-enforcer.amplify.app
- **Source:** https://github.com/adeosunabdulsamad/Habit_Tracker_Enforcer
- **Demo video:** `docs/DEMO_SCRIPT.md` (recording script)
- **Build article:** `docs/ARTICLE.md` (submission draft)

![Dashboard](docs/screenshot-dashboard.png)

## Why it exists 

Most habit trackers are polite. They show an empty square, a gentle streak counter, and let you
quietly abandon the thing you said mattered. Habit Enforcer treats a commitment like a contract:

1. **You set the terms.** Every commitment has a schedule, an emoji, an accent, and a stake.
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

## How it works

- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS v4, client-side routing with a SPA
  fallback.
- **Backend:** AWS Amplify Gen 3 managed Postgres with email/password sign-in.
- **Data:** four tables (`profiles`, `habits`, `checkins`, `strikes`), all protected by row-level
  security. Every policy is owner-only, and check-in/strike inserts additionally verify that the
  referenced habit belongs to the caller.
- **Enforcement:** pure TypeScript functions in `src/lib/enforcement.ts` compute streaks, keep
  rates, integrity, heatmaps, and lockdown state. They are unit-tested with Vitest.
- **Reconciliation:** on load, the client finds past scheduled days without a check-in, inserts
  missing strikes (idempotent thanks to a unique constraint), and closes strikes that have since
  been logged. No cron or background worker is needed.

### Data model

| Table | Purpose |
| --- | --- |
| `profiles` | Display name and enforcement level, one row per user |
| `habits` | Name, emoji, color, weekday schedule, stake, start date, archive date |
| `checkins` | One row per habit per date: `done` or `skipped` (with a required reason) |
| `strikes` | One row per missed scheduled date, with stake, resolution and receipt |

Integrity is always recomputed from check-ins and strikes, so the score can be audited rather than
trusted.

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

`local run` prints the app URL and the local backend endpoint. Sign-up emails (if verification is
enabled later) land in the Mailpit URL printed by `aws amplifygen3 local status`.

### Deploy

```bash
aws amplifygen3 deploy              # preview environment
aws amplifygen3 deploy -e production
```

The build runs `npm ci && npm run build`; `amplify.jsonc` publishes `dist/` with an SPA fallback.

## Cost

The app is designed to run on the Amplify **free tier**:

- Static hosting and the SPA fallback: free-tier allowance.
- Managed Postgres backend and auth: free-tier allowance (the backend pauses when unused).
- No paid integrations, no external APIs, no background workers.

Expected monthly cost for a demo-scale app: **$0**, assuming traffic stays inside the free-tier
limits. If the backend exceeds its allowance it pauses rather than billing overage.

## License

MIT — see [LICENSE](LICENSE).
