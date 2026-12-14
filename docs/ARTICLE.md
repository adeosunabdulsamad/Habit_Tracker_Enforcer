# Habit Enforcer: the habit tracker that locks you out

**Category:** #daily-life-enhancement

**Live app:** _add after deploy_ · **Repository:** _add after pushing_ · **Demo video:** _add after recording_

## The problem: habit trackers are too polite

I have abandoned more habit trackers than habits. The pattern is always the same: a hopeful first
week, a missed Tuesday, an empty square, and then the quiet negotiation where you decide the streak
"doesn't really count" this time. The app never objects. It just keeps showing the empty square.

That is the gap I wanted to close. A habit is not a wish; it is a commitment. And a commitment only
means something when breaking it has a cost. So I built **Habit Enforcer**, a habit tracker that
treats your daily promises like a contract — and locks the entire app when you fall too far behind.

## What it does

Every commitment has a name, a weekday schedule, and a stake. When you check in, you earn integrity.
When you miss a scheduled day, the app records a dated breach and forfeits the stake. Planned skips
are allowed, but they require a written reason and still cost half the stake.

The differentiator is the Enforcer. Each user chooses an enforcement level: **Gentle** tolerates two
unresolved breaches, **Strict** tolerates one, and **Brutal** tolerates none. Cross the line and the
dashboard, commitments, and settings disappear behind a full-screen lockdown. The only ways out are
to serve a penance — 20 push-ups, a two-minute cold shower, an hour without screens, a donation, and
so on — with a written receipt, or to log the work late. There is no dismiss button, no snooze, and
no way to negotiate with the screen.

Integrity is always derived from the record: +10 per fulfilled day, half the stake per planned skip,
and the full stake per breach. Serving a penance closes a breach but does not refund the points. The
score can be audited rather than trusted.

## How it is built

The frontend is Vite + React 19 + TypeScript with Tailwind CSS v4, deployed on AWS Amplify Gen 3 with
a SPA fallback. The backend is an Amplify-managed Postgres database with email/password sign-in. Four
tables hold the product: `profiles`, `habits`, `checkins`, and `strikes`. Every table has row-level
security with owner-only policies, and check-in and strike inserts also verify that the referenced
habit belongs to the caller.

The enforcement engine is a set of pure TypeScript functions, unit-tested with Vitest. It computes
streaks, keep rates, heatmaps, integrity, and lockdown state from the rows. There is no cron job and
no background worker: when the app loads, it finds past scheduled days without a check-in, inserts
the missing breaches (idempotent because of a unique constraint on habit and date), and closes
breaches that have since been logged. That design keeps the app cheap, deterministic, and easy to
reason about.

## The "aha" moment

The aha moment was realizing that enforcement does not need a scheduler. I had assumed a real
accountability app would need background jobs to "catch" missed days. But a habit tracker already
knows the schedule and the dates. If integrity and breaches are derived from the record, the app can
reconstruct the truth every time it opens. That turned a potentially expensive infrastructure
problem into a pure function — and made the lockdown feel immediate without any server-side
orchestration.

The second aha was that the lockdown is the product. A badge or a red row is easy to ignore; a screen
that refuses to show your dashboard is not. Early testers described it as "mean in a useful way,"
which is exactly the tone I wanted.

## A tip that helped

Use the Amplify Gen 3 skill from the AWS Agent Toolkit and work against the local stack first. The
`aws amplifygen3 local run` loop gives you Postgres, auth, Mailpit, and the dev server in one command,
and the migrations you write locally deploy unchanged. The skill's guidance on owner-only RLS
policies — wrap `auth.uid()` as `(select auth.uid())`, write one policy per operation, and never
"fix" access by disabling RLS — saved me from the classic mistake of shipping a table that looks
private but is readable by every signed-in user.

## What I learned and would do differently

I learned to treat the database policy as part of the product, not an implementation detail. The
lockdown is only credible if the underlying rows are genuinely private and the score cannot be edited
from the client. Deriving integrity from rows rather than storing a mutable total made that much
easier.

Next time I would add an accountability partner earlier. The current app is a strict witness of your
own behavior; a second person who can see the ledger and assign penances would make the social
pressure stronger. I would also add timezone-aware reminders, which need a scheduled job outside the
backend and were deliberately out of scope for this build.

## What it costs to run

The app is designed for the Amplify free tier. Static hosting, the managed Postgres backend, and
email/password auth all fit inside the free allowances, and the backend pauses when unused. There are
no paid integrations, no external APIs, and no background workers. For a demo-scale deployment the
expected monthly cost is **$0**; if usage exceeds the free allowance, the backend pauses rather than
billing overage.
