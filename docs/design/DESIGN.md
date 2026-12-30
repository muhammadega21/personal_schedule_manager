# Design System: Personal Schedule Manager

> **Purpose:** Single source of visual truth for generating Personal Schedule Manager screens in Google Stitch and maintaining visual consistency during the Figma handoff.
>
> **Product promise:** Plan smarter, adapt better. The interface helps people plan a realistic day, notice what is happening now, and recover gracefully when plans change.
>
> **Product constraints:** Responsive web application; Indonesian-first copy; `Asia/Jakarta` as the initial timezone; user-controlled scheduling; AI interprets language but never silently changes an active schedule.

---

## 1. Visual Theme & Atmosphere

### 1.1 Design direction — Quiet Momentum

Create a calm, precise productivity workspace that feels like a thoughtful personal planner rather than a project-management cockpit. The interface should communicate **clarity, reliability, and gentle forward motion**. It is practical enough for a dense daily timeline, but it must not feel crowded, sterile, childish, or overly decorative.

The visual metaphor is a well-organized desk: a clear writing surface, a strong time rail, a few carefully placed tools, and enough breathing room to notice what matters next. The product is a schedule-first application, so the calendar and activity timeline must carry the strongest visual weight. Do not create a marketing-style hero section inside the signed-in application.

- **Density:** 5/10 — balanced daily-app density. Show useful context without compressing labels or making the calendar feel like a spreadsheet.
- **Variance:** 6/10 — controlled asymmetry. Use an 8-column schedule area with a 4-column contextual rail on desktop; keep the actual time grid predictable and aligned.
- **Motion:** 4/10 — restrained, functional motion. Animation should clarify state changes, not compete with the user's attention.
- **Emotional tone:** calm, focused, capable, unobtrusive, and trustworthy.
- **Primary visual priority:** the current day, current activity, next activity, and decisions waiting for user approval.

### 1.2 Product interface principles

1. **Time is the primary axis.** Use consistent time alignment, readable hour labels, and clear event duration.
2. **Activity and task are not the same thing.** A task is the reusable activity definition; a scheduled occurrence is one dated instance. Screens must make this distinction understandable without exposing database terminology unnecessarily.
3. **Priority and flexibility are separate controls.** Priority describes importance (`Critical`, `Important`, `Normal`, `Optional`). Flexibility describes whether the time may be moved (`Fixed`, `Flexible`). Never merge these into one selector.
4. **The user remains in control.** Rescheduling is always previewed and explicitly approved. Never make the primary action imply that a proposed change has already happened.
5. **AI output is a draft.** Clearly label interpreted content as a draft until the user confirms it.
6. **Use progressive disclosure.** Show the few fields needed for the current decision first; place optional metadata in expandable details.
7. **No shame-based language.** A missed activity is a neutral state to recover from, not a failure message.

---

## 2. Color Palette & Roles

Use one coherent cool-neutral palette throughout the application. There is **one brand accent only**: muted Juniper Teal. Keep the accent below 80% saturation. Color is functional; it should not become decoration.

### 2.1 Core palette

| Semantic name | Hex | Functional role |
|---|---|---|
| **Mist Canvas** | `#F4F6F5` | Main application background; calm cool-neutral surface |
| **Paper Surface** | `#FFFFFF` | Primary content surface, menus, dialogs, and form fields |
| **Soft Slate Surface** | `#EDF1EF` | Subtle inset areas, secondary panels, selected neutral rows |
| **Charcoal Ink** | `#202825` | Primary text and high-emphasis icons; never use pure black |
| **Muted Sage Text** | `#68746F` | Secondary text, labels, timestamps, helper copy |
| **Quiet Border** | `#DDE4E0` | Dividers, input borders, table rules, card outlines |
| **Juniper Teal** | `#3E776B` | The single brand accent: primary actions, active navigation, focused states, current-time indicator |
| **Juniper Deep** | `#315F56` | Hover/pressed treatment within the same accent family |
| **Juniper Wash** | `#E8F1EE` | Low-emphasis accent background, selected rows, soft focus container |

### 2.2 Semantic feedback colors

These are reserved for status communication only. They are not additional brand accents and must not be used for decorative surfaces.

| Semantic name | Hex | Use |
|---|---|---|
| **Muted Success** | `#3E776B` | Completed, saved, healthy connection; reuse the brand accent |
| **Muted Warning** | `#986B32` | Schedule conflict, expiring proposal, permission attention |
| **Muted Danger** | `#A94D49` | Validation error, destructive action, failed request |
| **Neutral Status** | `#68746F` | Scheduled, postponed, optional, or inactive states |

Use an icon and a text label together with every semantic color. Never rely on color alone to communicate status or priority. Keep warning and danger backgrounds extremely pale; do not flood large sections with saturated status colors.

### 2.3 Color application rules

- Main canvas uses Mist Canvas; the schedule grid may sit directly on the canvas to avoid excessive card framing.
- Paper Surface is reserved for surfaces with a clear information or interaction boundary.
- Use Juniper Teal for one primary action per major screen, active navigation, focused controls, and the current-time marker.
- Do not give every category its own vivid color. Category labels should be neutral chips by default; custom category color can appear only as a small dot or narrow strip.
- Fixed and Flexible must remain distinguishable by iconography and labels, not by color alone.
- Priority labels must remain readable in monochrome or low-color environments.
- Dark mode is not part of the first Stitch pass. Do not invent a second palette; design the light theme first.

---

## 3. Typography Rules

Use **Geist** for all interface text and **Geist Mono** for time, date, durations, numerical counters, and compact metadata. Dashboard interfaces use sans-serif only.

| Role | Typeface | Size / line height | Weight / behavior |
|---|---|---:|---|
| Page title | Geist | 28–32 px / 1.2 | Semibold; calm, compact, not oversized |
| Section title | Geist | 18–20 px / 1.3 | Semibold |
| Card/event title | Geist | 14–16 px / 1.35 | Medium or semibold |
| Body | Geist | 14–16 px / 1.55 | Regular; prioritize legibility |
| Form label | Geist | 13–14 px / 1.35 | Medium |
| Helper / metadata | Geist | 12–13 px / 1.45 | Regular; use muted text, never too low contrast |
| Time / duration | Geist Mono | 12–14 px / 1.4 | Medium; use tabular numerals |
| KPI value | Geist Mono | 22–26 px / 1.2 | Medium; never use oversized decorative numerals |

### Typography behavior

- Use sentence case for navigation, buttons, headings, and helper text.
- Use Indonesian copy in the interface; preserve familiar technical terms only when they are more understandable (for example, “Fixed”, “Flexible”, or “AI”).
- Keep body copy to a comfortable line length of approximately 65 characters.
- Use tabular numerals for all time and duration values so columns remain visually stable.
- Distinguish hierarchy through weight, spacing, and restrained color—not excessive font-size jumps.
- Never use Inter, generic serif fonts, all-caps paragraph labels, or decorative gradient text.

---

## 4. Component Stylings

### 4.1 Application shell

- **Desktop sidebar:** 232–248 px wide; fixed within the application shell; Mist Canvas or Paper Surface background; simple wordmark at top; navigation grouped by everyday use.
- **Top bar:** 64–72 px high; date context and page actions; use a Quiet Border bottom rule rather than a heavy shadow.
- **Content width:** up to 1440 px; centered within available space with 28–32 px desktop gutters.
- **Main grid:** 12-column CSS Grid. Dashboard uses an 8-column main timeline and a 4-column contextual rail. Avoid equal-width card rows.
- **Mobile shell:** compact top bar and a four-item bottom navigation: Today, Calendar, Activities, More. Put Templates, AI Assistant, Reports, and Settings inside More. Keep Quick Add one tap away.

### 4.2 Buttons

- **Primary:** Juniper Teal fill, white label, 10–12 px radius, 44 px minimum height, 16–20 px horizontal padding.
- **Secondary:** Paper Surface with Quiet Border and Charcoal Ink label.
- **Tertiary / ghost:** transparent, no border until hover or focus; use for low-impact actions.
- **Destructive:** muted danger text and restrained border; require confirmation for irreversible actions.
- **Icon button:** 40–44 px square target, accessible label, subtle hover background.
- **Interaction:** active state compresses by 1 px using transform; hover changes surface or accent shade, never adds a glow. Focus uses a clearly visible 2 px Juniper focus ring with offset.
- Use one dominant primary action per screen or dialog. Secondary actions should not compete visually.

### 4.3 Inputs and forms

- Place the label above the field. Do not use floating labels.
- Default field height 44–48 px; multiline composer can grow up to a sensible maximum before internal scrolling.
- Use Paper Surface, Quiet Border, 10–12 px radius, and Charcoal Ink text.
- Focus uses Juniper Teal border/ring; validation message appears immediately below the field.
- Helper text is muted and short. Error text is explicit and actionable.
- Use native, understandable controls for date, time, duration, recurrence, and priority. Do not hide important schedule fields inside icon-only interactions.

### 4.4 Schedule event blocks

Schedule events are the signature component of the product.

- Use a clear start-time label, activity title, and end time/duration. Keep time values in Geist Mono.
- Use a narrow left rail or top rule for event emphasis; avoid large saturated color fills.
- `Fixed` events show a lock icon and a visible “Tetap” label.
- `Flexible` events show a move/shuffle icon and a visible “Fleksibel” label.
- Priority is a separate compact text badge: Critical, Important, Normal, Optional.
- Status is shown as a small icon plus label when there is room; do not use color alone.
- Scheduled events use a neutral background. In-progress events use a subtle Juniper Wash fill and a restrained live indicator. Completed events reduce visual emphasis but remain readable. Postponed and skipped events appear in activity history or a distinct muted state.
- Event height follows duration where possible; titles may wrap, but essential actions must not be clipped.

### 4.5 Cards, panels, and dividers

- Use cards only when elevation communicates hierarchy or when an independent action needs a clear container.
- Default panels use flat Paper Surface with a 1 px Quiet Border and 14–16 px radius.
- For dense lists, use horizontal dividers and whitespace instead of wrapping every row in a card.
- Dashboard KPI metrics should be an inline metric strip, not three identical decorative cards.
- Avoid heavy shadows. If needed, use a soft, low-opacity shadow with a neutral tint.
- Modal dialogs use 18–20 px radius, clear title, concise explanation, and a deliberate action order.

### 4.6 Badges and status labels

- Compact, text-first, neutral background, 6–8 px radius or full pill only for small categorical labels.
- Always pair status color with a word and, where useful, an icon.
- Do not use badges for every piece of metadata. Keep category, priority, flexibility, and occurrence status visually distinct.

### 4.7 AI input and draft components

- Quick Add composer is visually prominent but not a full-screen chatbot by default.
- Show a text area, a short example, and one primary action: “Interpretasikan”.
- Explain that the text is processed to create an editable draft. Do not imply the AI has already saved anything.
- Parsing state uses a skeleton matching the eventual draft layout; do not use a generic spinner alone.
- Clarification appears as one clear question at a time, with a small answer field or concise choices.
- Draft preview items must show title, date, time or “Belum dijadwalkan”, duration, priority, category, flexibility, and recurrence only when relevant.
- Each item can be edited or removed before confirmation. Batch confirmation must make the number of items clear.
- Conflict warnings appear inline next to the affected item, with clear options: edit time, save as unscheduled, or request a reschedule proposal.
- The final action label must say “Simpan aktivitas” or “Konfirmasi dan simpan”; never just “Done”.

### 4.8 Reschedule proposal components

- Present a proposal as a decision surface, not an automatic system alert.
- Show the trigger/reason first, then a before/after comparison for each changed occurrence.
- Use a compact time-change table or stacked comparison rows; do not rely on color to distinguish old and new times.
- Show unchanged events only when needed to explain surrounding schedule context.
- Primary action: “Terapkan perubahan”. Secondary: “Edit rekomendasi”. Tertiary: “Tolak”.
- Display the number of affected activities before approval.
- A stale proposal shows a clear warning and an action to recalculate; it must not offer an approval action for outdated data.

### 4.9 Activity tracking and reminder controls

- Scheduled activity has a clear “Mulai” action.
- In-progress activity has elapsed/actual time and a “Selesaikan” action.
- Reminder actions: “Mulai sekarang”, “Tunda 10 menit”, “Jadwalkan ulang”, and “Lewati”.
- Use a quiet toast for success, a compact inline banner for pending decisions, and a persistent panel for unresolved conflicts.
- A missed activity must use neutral language (“Belum dimulai” or “Waktu terlewat”), not blame-based copy.

### 4.10 Loading, empty, and error states

- **Loading:** skeletons match actual layout dimensions and use a restrained shimmer only while content is loading.
- **Empty dashboard:** provide one useful next step, such as adding a task or creating a recurring template; no generic empty illustration with filler copy.
- **Empty calendar:** show the selected date and a simple add-activity action.
- **Empty templates:** explain that a template can reduce repeated manual entry and provide one primary action.
- **AI failure:** keep the original text, explain the failure, and offer manual entry or retry.
- **Save failure:** retain the editable draft; never discard user input.
- **No reschedule slot:** state why no valid slot exists and offer safe alternatives.
- **Offline / notification permission:** communicate capability and fallback clearly.

---

## 5. Layout Principles

### 5.1 Desktop composition

- Target reference frame: **1440 × 1000 px**.
- Sidebar: 240 px; content begins after a 1 px separator.
- Top bar: 68 px.
- Main content padding: 28–32 px.
- Dashboard layout: main schedule timeline (8 columns) + contextual panel (4 columns), with a 24 px gutter.
- Keep page headings left-aligned. The dashboard is a working surface, not a centered landing page.
- Use consistent time labels aligned to the left edge of the timeline grid.
- Prefer one meaningful vertical timeline with contextual panels over multiple rows of equally sized cards.

### 5.2 Calendar composition

- Day View is the default schedule view and must be the most polished calendar state.
- Week View is a secondary view with a clear weekday header and time grid.
- Month View is not part of the MVP screen set; do not invent a month-grid experience in the first generation pass.
- Use a persistent date navigation control and a Day / Week segmented switch.
- Display a current-time line only on the selected current day. Keep it subtle and clearly labeled.
- Ensure event blocks can show title, time, priority, and fixed/flexible state without overcrowding.

### 5.3 Mobile-first collapse (< 768 px)

- Collapse all multi-column layouts to one column; no exceptions.
- Reference mobile frame: **390 × 844 px**; also verify at **360 px** width.
- Desktop sidebar collapses to a compact top bar and four-item bottom navigation.
- Dashboard contextual panels become stacked sections in a deliberate order: current activity, next activity, pending proposal, then the remaining timeline.
- Week View becomes a selected-day agenda with a horizontally scrollable date selector, not a seven-column miniature grid.
- Forms become full-width; modal dialogs become bottom sheets where appropriate.
- Touch targets are at least 44 × 44 px. Avoid tiny calendar drag handles as the only way to reschedule.
- No horizontal page overflow. Long activity titles wrap or truncate with an accessible detail view.
- Keep the primary add action reachable without covering the bottom navigation or last timeline row.

### 5.4 Tablet behavior (768–1023 px)

- Collapse the sidebar into a compact rail or drawer.
- Use a single-column dashboard or a narrow 7/5 split only if content remains readable.
- Avoid showing the full desktop week grid if day columns become too narrow; provide a day agenda fallback.

### 5.5 Grid and spacing

- Use CSS Grid for page-level composition; do not rely on percentage `calc()` hacks.
- Base spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px.
- Page section gaps: 28–36 px desktop, 20–24 px mobile.
- Form field gaps: 16–20 px.
- Panel padding: 20–24 px desktop, 16 px mobile.
- Align edges consistently across headings, filters, and content tables.
- Do not use overlapping UI elements or absolute-positioned text layers.

---

## 6. Motion & Interaction

Motion is a feedback tool. It should make the application feel responsive without drawing attention away from planning and execution.

### 6.1 Motion language

- Use spring-like easing for dialogs, sheets, menu surfaces, and small state transitions. Default spring reference: `stiffness: 100`, `damping: 20`.
- Typical interaction transitions: 140–220 ms; use opacity and transform only.
- Use staggered reveal for the first load of a dense list, with very small delays (20–35 ms) and no theatrical cascade.
- Dragging is not required for core schedule editing; accessible buttons and forms must provide equivalent behavior.
- Active/in-progress activity may use one subtle breathing indicator. The rest of the dashboard remains still.
- Current-time marker may update position at minute boundaries without continuous visual movement.
- Skeleton shimmer is allowed only during loading and must stop once content appears.
- Respect `prefers-reduced-motion`; remove looping effects and use immediate state changes when requested.

### 6.2 Interaction behavior

- Buttons depress by 1 px on press and restore on release.
- Menus and popovers appear with a small opacity/translate transition.
- Dialog open/close uses a restrained spring; never animate layout dimensions across the whole page.
- When a user approves a reschedule, update the schedule after server confirmation; show a brief success state and preserve a path to view history.
- If a request fails, keep the current form and display the error inline.
- Do not animate `top`, `left`, `width`, or `height`; use `transform` and `opacity` only.

---

## 7. Responsive and Accessibility Rules

- All screens must be designed desktop-first and then deliberately adapted for mobile; do not merely scale desktop screenshots down.
- Minimum body text: 14 px for compact metadata and 16 px for ordinary reading copy where possible.
- Minimum interactive target: 44 × 44 px.
- Provide visible keyboard focus for every interactive element.
- Use semantic heading order and clear form labels.
- Ensure contrast for normal text and controls; muted text must remain readable.
- Status must be conveyed through text/icon plus color, never color alone.
- Provide accessible names for icon-only buttons.
- Avoid hover-only information and interactions.
- Use logical keyboard order in dialogs and return focus to the triggering control when closed.
- Date/time inputs must have explicit labels and show the user's timezone where ambiguity is possible.
- Use Indonesian copy consistently and 24-hour time format (`08.00`, `13.30`) in the user interface.

---

## 8. Anti-Patterns (Banned)

**NEVER DO:**

- No emojis anywhere in the application UI.
- No Inter font and no generic system-font-only design for the primary interface.
- No generic serif fonts; dashboards use sans-serif only.
- No pure black (`#000000`) and no random warm/cool gray mixtures.
- No neon colors, purple/blue neon AI aesthetic, gradients, or outer glow shadows.
- No more than one brand accent color.
- No excessive gradient text, decorative gradients, or glassmorphism.
- No custom mouse cursors.
- No overlapping text, layered image stacks, or content that collides at responsive sizes.
- No three equal feature cards in a row as a default layout.
- No generic analytics cards that consume large space without helping a decision.
- No emoji-based status icons; use a consistent outline icon set (Lucide-style).
- No generic placeholder names such as John Doe, Acme, or Nexus.
- No fake performance metrics, fake percentages, or decorative round-number KPIs.
- No AI copywriting clichés such as “Elevate”, “Seamless”, “Unleash”, or “Next-Gen”.
- No filler text such as “Scroll to explore”, “Swipe down”, or bouncing arrows.
- No stock photography in the signed-in planner interface; the product is a tool, not a marketing site.
- No automatic schedule changes without an explicit user approval step.
- No conflation of priority, category, status, and schedule flexibility.
- No month-view calendar or native-app concepts in the MVP screen set unless the product scope is explicitly revised.

---

## 9. Stitch Generation Guidance

Use this file as the design-system source for every screen prompt. Generate screens as connected parts of the same product, not as unrelated visual experiments.

### 9.1 Global generation instruction

> Follow `DESIGN.md` exactly. Design a responsive Indonesian-first Personal Schedule Manager web application. Use the Quiet Momentum visual direction, the Juniper Teal single accent, Geist and Geist Mono typography, the defined spacing and component rules, and the no-glow/no-gradient/no-purple constraints. Keep the schedule timeline as the dominant information surface. Priority and flexibility are separate concepts. AI output is always an editable draft. Reschedule proposals are never applied without explicit user approval. Use realistic Indonesian activity examples and 24-hour time labels. Do not invent features outside the MVP.

### 9.2 Required reference frames

- Desktop: 1440 × 1000 px.
- Mobile: 390 × 844 px; check at 360 px width.
- Tablet: 834 × 1112 px for shell and calendar verification if supported.

### 9.3 Generation sequence

1. Application shell and Dashboard / Today.
2. Calendar / Day View, then Week View.
3. My Activities list and Activity detail.
4. Schedule Templates list and editor.
5. AI Activity Input: composer, clarification, draft preview, conflict state, saved state.
6. Smart Rescheduler proposal preview and stale proposal state.
7. Reminder / In-progress activity state.
8. Settings and onboarding preferences.
9. Productivity Report only after the P0 MVP screens are consistent (P1).
10. Generate mobile adaptations after the desktop structure is approved.

### 9.4 Content rules for generated screens

Use realistic sample content such as:

- Kuliah Sistem Informasi — 08.00–12.00 — Fixed — Critical.
- Belajar React.js — 13.00–14.00 — Flexible — Important.
- Istirahat — 15.00–16.00 — Fixed or Flexible only when explicitly configured.
- Mengerjakan skripsi — 19.00–21.00 — Flexible — Important.
- Mengurus administrasi kampus — one-time activity inserted into an existing day.

Use varied but plausible values. Mark sample data as illustrative in the design documentation. Do not make up success percentages or claim activities were completed unless the sample state explicitly shows that status.

---

## 10. Handoff Expectations

The Stitch output will be exported or transferred to Figma for review and refinement. Preserve the following structure as far as the export workflow permits:

- A consistent application shell across all pages.
- Separate desktop and mobile frames for each important screen.
- Clear layer naming for page regions, navigation, timeline, event blocks, panels, forms, and dialogs.
- Reusable patterns for buttons, fields, badges, event blocks, activity rows, proposal rows, and navigation items.
- Explicit variants for default, hover, focus, pressed, disabled, loading, error, empty, and selected states where relevant.
- Auto Layout or equivalent responsive constraints on repeated lists and panels after import.
- No flattened screenshot-only delivery for core interface screens when editable layers are available.

Recommended Figma page organization:

1. `00 — Foundations`
2. `01 — App Shell & Dashboard`
3. `02 — Calendar`
4. `03 — Activities & Templates`
5. `04 — AI Input & Rescheduling`
6. `05 — Reminders & Tracking`
7. `06 — Settings & Onboarding`
8. `07 — Components & States`
9. `08 — Mobile`
10. `09 — P1 Reports`

Before treating a screen as implementation-ready, check text truncation, real date/time density, empty/loading/error states, keyboard focus, mobile touch targets, and the no-silent-rescheduling rule.
