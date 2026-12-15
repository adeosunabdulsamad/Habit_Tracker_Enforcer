# Habit Enforcer — design audit and brief

## Phase 1 audit

The current interface has a recognizable editorial direction, but it is not yet a coherent product system. The dark canvas, display serif, and lime accent are repeated across screens; that consistency is undermined by three font families, several unrelated accent colors, emoji used as habit and penance marks, and card-heavy layouts with similar borders and corner radii. Ambient blur, a grain overlay, and entrance/pulse animation add decoration rather than helping users understand their record. Several labels and supporting details are tiny uppercase mono text, which weakens hierarchy and readability.

There are no purple/blue gradients, but the lime/rose/amber/sky/violet palette competes for attention. The habit color picker encourages more per-item colors, while status colors and brand emphasis are not clearly separated. Mobile navigation and some compact controls need explicit touch-target checks. Focus indication exists globally, and most form fields have labels; however, loading, error, and empty states are inconsistent across surfaces. Errors are often plain inline text, and most async actions only expose busy copy on their buttons. The initial boot screen is the only shared loading treatment. Some empty states already exist, especially on the dashboard and ledger, but they use page-specific treatments rather than a reusable pattern.

The supplied desktop screenshots confirm the same visual language across dashboard, commitments, ledger, settings, auth, and lockdown. The mobile lockdown screenshot shows the long penance form becoming a tall scroll; the severity cue should remain clear without relying on an oversized headline or color glow.

### Screens and application states

| Screen/state | Current structure | Audit notes |
| --- | --- | --- |
| Boot/loading (`BootScreen` in `App.tsx`) | Centered logo and “Checking your record…” pulse | No progress or skeleton context; the pulsing lime dot is decorative. Establish a calm, stable loading state. |
| Authentication (`AuthPage`) | Two-column marketing/features and sign-in/sign-up card; demo entry | Three-feature promo grid, oversized display headline, and blurred color fields compete with the account task. Demo, tabs, and submit all have similar emphasis. Inline errors are present; distinguish the primary action and give feedback a consistent role. |
| Dashboard (`DashboardPage`) | Today summary, three metrics, due habits, record heatmap, breach ledger, enforcement summary | Too many similarly weighted cards and metrics. The main action is not clearly dominant. Dashboard has useful empty/rest states, but score and keep rate are presented primarily as numbers; the heatmap needs a legible scale and per-day detail. |
| Commitments (`HabitsPage`) | Summary metrics, active and retired habit rows, create/edit and delete dialogs | Habit emoji and user-selectable colors create a noisy palette. Dense metadata and repeated card borders make the list feel like a stack of templates. Empty active state exists; archived/async states are less explicit. |
| Ledger (`LedgerPage`) | Breach metrics, all/open/closed filter, breach list, penance dialog | Repeats the dashboard’s card/list treatment. The open state depends heavily on rose; filters and action controls are compact. Empty state exists, but needs to be consistent with shared empty-state language. |
| Settings (`SettingsPage`) | Identity, account/danger zone, enforcement levels, build information | Multiple sections share the same panel/card styling. Enforcement choices read as three cards rather than a clear setting with consequences. Save/error feedback is inconsistent between sections. |
| Lockdown (`Lockdown` component) | Breach explanation/list, penance form, late-log and sign-out actions | Seriousness currently comes from oversized italic copy, red text, and ambient red/amber blur. Keep the breach count, consequence, and single clearance path unmistakable through structure, wording, and restrained status treatment. |

### Shared components

| Component | Current role | Audit notes |
| --- | --- | --- |
| `AppShell` | Desktop sidebar, mobile header/bottom nav, integrity summary, breach banner, lockdown gate | Sidebar and page use competing status treatments; compact mobile nav needs verified 44px targets. The unresolved-breach banner is another panel competing with page headings. |
| `HabitCard` | Daily commitment status and done/skip/undo actions | Emoji tile and per-habit color stripe add visual noise. Several status/action elements compete within one card; errors and busy state are local but not standardized. |
| `HabitForm` | Commitment create/edit dialog form | Emoji selector and six-color picker undermine the single-accent direction. Controls are compact and use several pill styles; retain clear labels and validation. |
| `Heatmap` | Twelve-week daily completion grid and legend | Cells are too small for touch or keyboard inspection; native title text is the only per-day detail. Legend and cell colors are not a sufficiently explicit data scale. |
| `Lockdown` | Full-screen enforcement gate | Blurred color fields and large display typography are decorative. Make its status and next action direct, calm, and high-contrast. |
| `Logo` | Shared brand mark and wordmark | Lime tile and serif/mono combination contribute to the current multi-font identity; align with the chosen type pair and accent. |
| `Modal` | Shared dialog frame and close handling | Strong radius, heavy shadow, and backdrop blur. Dialog markup has Escape handling but needs focus-management and reduced-motion review during implementation. |
| `PenanceForm` | Breach details, penance selection, note, late-log/submit actions | Penance options use emoji and repeat bordered rounded controls. Validation and busy labels exist; make choice, receipt field, and primary resolution action easier to scan. |

The UI also relies on shared utility classes in `src/lib/ui.ts` for cards, buttons, inputs, and labels. These are currently style-string conventions rather than reusable, typed primitives; Phase 2 should consolidate the presentation without changing domain behavior.

## Design brief

### Product personality

Serious, accountable, calm, and slightly strict. The interface should feel like a dependable personal record, not a game or a threat display. Use plain language, visible consequences, and a clear next step. Reserve severity for actual breaches and destructive actions.

### Color

- **One brand accent:** forest green. Use it for the primary action, selected state, and positive completion; use theme-adjusted shades from the same hue family to maintain contrast.
- **Neutrals:** warm paper and charcoal/graphite surfaces, with distinct text, muted-text, border, and raised-surface tokens. Avoid pure black/white as the default canvas.
- **Semantic status:** use a restrained, accessible red only for breach/error/destructive meaning. Do not introduce amber, blue, violet, or per-habit accent colors as additional brand accents; pair status color with text/icons, never color alone.
- Provide both light and dark token sets. Default to `prefers-color-scheme`, while keeping semantic roles and contrast consistent in either theme.

### Typography

Use one Google Fonts pair: [DM Sans](https://fonts.google.com/specimen/DM+Sans) for all interface copy and headings, and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) only for compact dates, scores, and technical metadata. This replaces the current serif/sans/mono trio; do not add another family.

Suggested scale (rem): body 1 (16px), small 0.875 (14px), label 0.75 (12px), page title 2.5–3 (40–48px), section title 1.5 (24px), metric 2–3 (32–48px). Use restrained weight and line-height; avoid using tiny, widely tracked uppercase text for essential content.

### Layout and shape

- **Spacing:** use a 4px base with an 8px rhythm: 4, 8, 12, 16, 24, 32, 40, 48, 64px. Use consistent page gutters and section gaps; add whitespace through layout, not empty decorative panels.
- **Radii:** 4px for small controls, 8px for inputs and compact surfaces, 12px for cards/dialogs. Reserve full pills for badges or segmented controls, not every button and container.
- **Elevation:** prefer borders and surface contrast. Use one subtle, low-opacity shadow for overlays if needed; no glow, colored shadow, or stacked shadow treatment.
- Keep content left-aligned and layouts responsive from 360px through 1440px. Use a single strong page heading and one clearly primary action per screen.

### Motion and accessibility

Use 150–200ms transitions only for hover, focus, and dialog state. No ambient, looping, or entrance animation. Honor `prefers-reduced-motion` by removing nonessential transitions. Maintain WCAG AA contrast, visible keyboard focus, labelled fields, semantic status text, stable loading placeholders, and minimum 44px touch targets. Data visualizations must include a consistent scale/legend and keyboard-accessible detail, not rely on color or hover alone.
