# Habit Enforcer — design system and implementation

This document describes the interface that ships in `src/`. It replaces the pre-redesign audit and
brief: the paper-and-forest system below is the implemented design, not a proposal.

The product is a habit tracker with contract stakes and an enforcement gate. The visual language
should feel like a dependable personal record: calm, legible, and serious without turning everyday
accountability into a threat display.

## Design intent

- **One clear job per screen.** The primary action is visible without competing cards or badges.
- **The record is the product.** Integrity, streaks, the heatmap, and the breach ledger are shown as
  auditable facts, not decorative scores.
- **Consequences are explicit.** Breaches and destructive actions use restrained danger styling;
  everything else uses the single forest accent.
- **The interface stays quiet.** Borders, surface contrast, and typography carry hierarchy. There is
  no ambient animation, glow, or multi-color decoration.
- **The gate is unmistakable.** Lockdown removes the dashboard, commitments, and settings entirely
  and offers one clearance path.

## Visual language

### Color

Tokens live at the top of `src/index.css` and have light and dark values driven by
`prefers-color-scheme`.

| Role | Light | Dark |
| --- | --- | --- |
| App canvas | `#f5f6f2` warm paper | `#171b18` |
| Surface | `#ffffff` | `#202621` |
| Subtle surface | `#ecefea` | `#29312b` |
| Primary text | `#202820` | `#edf1eb` |
| Muted text | `#555f56` | `#b4beb4` |
| Border | `#d3dad2` | `#3a463d` |
| Accent | `#376548` forest green | `#a9c9ae` |
| Accent soft | `#e7efe8` | `#293b2e` |
| Danger | `#a33135` | `#f28a86` |
| Danger soft | `#f8e9e8` | `#432b2b` |

Rules:

- Forest green is the only brand accent. It marks primary actions, active navigation, completed
  states, and positive data.
- Red is reserved for breaches, errors, and destructive actions. It is always paired with text or an
  icon; color alone never carries meaning.
- Habit icons are rendered as a shared lucide mark in the accent-soft tile. The schema still carries
  a legacy `color` field, but the UI no longer exposes a per-habit color picker.
- Both themes use the same semantic roles. Contrast is checked in both light and dark modes.

### Typography

- **DM Sans** for all interface copy and headings.
- **IBM Plex Mono** only for dates, scores, labels, and technical metadata.
- No third family.

The working scale is:

| Role | Size |
| --- | --- |
| Page title | `clamp(32px, 4vw, 44px)` |
| Section title | `21px` |
| Body | `15–16px` |
| Small / metadata | `12–14px` |
| Label / kicker | `11px`, mono, uppercase with restrained tracking |
| Metric | `32px` mono, with a smaller sans unit |

### Space, shape, and elevation

- 4px base with an 8px rhythm: `4, 8, 12, 16, 24, 32, 40, 48, 64`.
- Radii: `4px` controls, `8px` inputs and marks, `12px` cards and dialogs, full pills only for
  badges and status.
- Cards use a 1px border and a flat surface. Dialogs use one low-opacity overlay shadow.
- Content is left-aligned. Page headers put the title and primary action on one line on desktop and
  stack them on mobile.

### Motion

- Hover, focus, and dialog transitions run at `160–180ms`.
- There is no looping, entrance, or ambient animation.
- `prefers-reduced-motion: reduce` collapses transitions and animations.

## Layout

- **Desktop:** a 72px top bar with brand, primary navigation, integrity score, account name, and sign
  out. The page content is capped at `1120px`; the top bar inner width is capped at `1240px`.
- **Tablet:** at `900px` the dashboard and settings switch to one column; the dashboard aside becomes
  a two-column row; enforcement options stack.
- **Mobile:** at `680px` the top navigation is replaced by a fixed bottom navigation bar with
  icon-and-label links, 48px minimum touch targets, and safe-area padding. Page headers stack, and
  page actions become full width. At `380px` the compact rules tighten further.
- The main page rhythm is a `32px` gap with `40px` top and `64px` bottom padding on desktop.
- Dialogs become bottom sheets below `639px`.

## Screens

### Boot and authentication

`BootScreen` shows the wordmark and two skeleton bars while the session and profile load. It is a
calm placeholder, not a spinner or pulsing dot.

`AuthPage` is a two-column layout on desktop: a short product statement and three concrete benefits
on the left, and a single account card on the right. On mobile the statement stacks above the card.
The card presents **Explore the demo** first, then a sign-in/create-account switch, then email and
password fields. Errors are inline and announced with `role="alert"`. The privacy note states that
email verification is off for this build.

Sign-in includes **Forgot password?**, which switches to an email-only request form with a generic
success message. The emailed link opens `/reset-password?token=…`; that screen validates the new
password and shows an unavailable-link state when the token is missing, invalid, or expired.

### Dashboard

The dashboard answers “what do I need to do today?” before showing history.

- Page header: date, “Today’s plan”, completion summary, and **New commitment**.
- Summary row: the integrity score with an earned/deducted bar, best active streak, and 30-day keep
  rate.
- **Due today:** one progress bar and one card per scheduled commitment. Each card shows the habit
  mark, schedule, streak, stake, current status, and the primary **Mark complete** action. A
  completed card gets a left accent edge.
- **The record:** a 12-week heatmap with a legend for kept, partial, skipped, breach, and rest days.
  Cells are keyboard-focusable and carry an accessible per-day description.
- **Breaches:** the four most recent entries, with an open/clear badge and a link to the full ledger.
- **Your contract:** the current enforcement level and the open-breach tolerance.

### Commitments

The commitments page is a compact list of active and archived contracts.

- Summary strip: active count, total points at stake, best streak.
- Active rows: habit mark, name, schedule, stake, streak, and **Edit**, **Archive**, **Delete**.
- Archived rows are visually quieter and offer **Restore**.
- Empty states use the shared `EmptyState` pattern.
- **New commitment** opens a wide dialog with name, icon presets, stake presets, schedule presets,
  and a custom weekday picker. The footer explains the consequence of a missed day.

### Breach ledger

The ledger is the full history of missed scheduled days.

- Summary: total breaches, open, points forfeited, closed.
- Filter: all entries, open, closed.
- Each entry shows the habit mark, date, relative day, forfeited points, resolution note, and status.
- Open entries offer **Log work late** and **Serve penance**.
- A closing note explains the scoring rule: a resolution does not restore points.

### Settings

Settings is a two-column layout on desktop and one column below `900px`.

- **Profile:** display name and account email.
- **Password:** current password, new password, and confirmation; changing it signs out other
  devices.
- **Enforcement:** three stacked options with plain-language consequences and the current open-breach
  count.
- **Google Calendar:** connect switch, status, linked-event count, sync action, last sync result, and
  disconnect choices. The card is hidden when `VITE_GOOGLE_CLIENT_ID` is empty.
- **Account:** sign out and the destructive **Delete all data** action.
- **About your record:** a short explanation that integrity is derived, plus the commitment count.

The danger zone is visually separated and uses danger styling only for the destructive action.

### Lockdown

Lockdown replaces the application shell when the unresolved-breach count exceeds the contract
tolerance.

- Header: wordmark and sign out.
- Left: the breach count, the contract explanation, the open-breach list, and the instruction to
  select a breach.
- Right: a clearance card with the selected breach, penance choices, a required receipt, **Log work
  late**, and **Serve penance**.
- Mobile stacks the explanation above the clearance card; the breach list and penance grid remain
  scannable, and the long form scrolls naturally.

## Shared components

| Component | Role | Design notes |
| --- | --- | --- |
| `AppShell` | Top bar, navigation, account, integrity, breach notice, mobile nav | One accent underline for the active route; the unresolved-breach notice is a single restrained strip. |
| `HabitCard` | Today’s commitment row | Status is a badge with icon; complete cards get an accent edge; actions stay at the end of the row. |
| `HabitForm` | Create/edit contract dialog | Icon, stake, and schedule are preset groups; custom weekdays only appear when needed. |
| `Heatmap` | 12-week consistency grid | Five-state legend, keyboard focus, per-cell accessible label. |
| `IntegrityChart` | Score plus earned/deducted bar | The bar is a figure with a text equivalent, not a bare chart. |
| `Modal` | Shared dialog | Focus trap, Escape handling, body scroll lock, focus restoration, bottom-sheet layout on mobile. |
| `PenanceForm` | Breach resolution | Penance choices, required receipt, late-log alternative, busy/error states. |
| `Primitives` | Button, Input, TextArea, Card, Badge, Dialog, EmptyState, Skeleton | Typed, reusable building blocks; variants are `primary`, `secondary`, `ghost`, and `danger`. |
| `Marks` | Habit and penance icon maps | Emoji values are mapped to lucide icons so the interface keeps one visual language. |

## States and feedback

- Loading: shared skeletons on boot and during session/profile load.
- Empty: `EmptyState` with an icon, title, description, and an optional action.
- Busy: buttons change copy and disable while a mutation is in flight; the local row remains visible.
- Errors: inline `role="alert"` messages for forms and row actions; the Google Calendar failure is a
  non-blocking global banner with **Retry** or **Reconnect & retry**.
- Success: short inline confirmations such as “Changes saved” and the last Google sync result.
- Destructive actions: confirmation dialogs with explicit consequences and a danger button.

## Accessibility

- Visible focus rings on interactive elements, including heatmap cells.
- Minimum 44px touch targets for controls; mobile navigation links are at least 48px tall.
- Form fields have labels; dialogs are labelled, modal, and focus-trapped.
- Status uses text and icons, not color alone.
- Data visualizations have legends, text equivalents, and keyboard-accessible detail.
- Reduced-motion preference is honored.
- Contrast is designed for WCAG AA in both light and dark themes.

## Backend and data model

The redesign runs on an AWS Amplify Gen 3 backend: managed Postgres plus email/password auth.

| Table | Purpose |
| --- | --- |
| `profiles` | Display name and enforcement level, one row per user |
| `habits` | Name, icon, legacy color token, weekday schedule, stake, start date, archive date |
| `checkins` | One row per habit per date: `done` or `skipped` with a reason |
| `strikes` | One row per missed scheduled date, with stake, resolution, and receipt |
| `calendar_links` | Google event and calendar IDs for each linked habit, one row per habit |

- Every table is owner-only under row-level security. Check-in, strike, and `calendar_links` inserts
  also verify that the referenced habit belongs to `auth.uid()`.
- `calendar_links` updates require habit ownership so a link cannot be moved to another user’s
  habit. The unique `habit_id` constraint keeps one event link per habit.
- Integrity is derived from check-ins and strikes in `src/lib/enforcement.ts`; it is never stored as
  a mutable total.
- `src/lib/api.ts` owns Data API access. `reconcile()` creates strikes for past scheduled days
  without a check-in and closes strikes that now have a check-in. The unique `(habit_id,
  missed_date)` constraint makes reconciliation idempotent.
- `src/state/AppData.tsx` owns the session, profile bootstrap, snapshot loading, and mutations. Every
  action calls the API and then refreshes, so the database remains the source of truth.
- The Google Calendar token lives only in module memory in `src/lib/googleCalendar.ts`. It is never
  written to storage or the database. Google failures never block a habit save; the UI keeps the
  local change and offers a retry.

Schema changes are new files in `migrations/`; the calendar-link migration is
`migrations/20261216065712_add_calendar_links_for_google_calendar_events.sql`.

## Implementation map

| Area | Files |
| --- | --- |
| App shell and routing | `src/App.tsx`, `src/components/AppShell.tsx` |
| Design tokens and responsive CSS | `src/index.css` |
| Shared primitives | `src/components/Primitives.tsx`, `src/components/Marks.tsx` |
| Dashboard and record | `src/pages/DashboardPage.tsx`, `src/components/Heatmap.tsx`, `src/components/IntegrityChart.tsx` |
| Commitments | `src/pages/HabitsPage.tsx`, `src/components/HabitForm.tsx`, `src/components/HabitCard.tsx` |
| Ledger and lockdown | `src/pages/LedgerPage.tsx`, `src/components/Lockdown.tsx`, `src/components/PenanceForm.tsx` |
| Settings and Google Calendar | `src/pages/SettingsPage.tsx`, `src/lib/googleCalendar.ts`, `src/lib/calendarEvent.ts` |
| Backend access | `src/lib/api.ts`, `src/state/AppData.tsx`, `migrations/` |

## Screenshot set

The screenshots in this folder are captured from the implemented design at 1440px desktop width and
390px mobile width.

- [Authentication](screenshot-auth.png)
- [Dashboard](screenshot-dashboard.png)
- [Commitments](screenshot-habits.png)
- [Breach ledger](screenshot-ledger.png)
- [Breach ledger after resolution](screenshot-ledger-clean.png)
- [Settings](screenshot-settings.png)
- [Lockdown](screenshot-lockdown.png)
- [Mobile authentication](screenshot-mobile-auth.png)
- [Mobile lockdown](screenshot-mobile-lockdown.png)

![Dashboard](screenshot-dashboard.png)

![Lockdown](screenshot-lockdown.png)
