# Design Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the web app a Duolingo-style shell. That means a top bar for stats and the account, a bottom tab bar, and a decluttered Today screen. On the run screen it means a richer top bar, aligned digit rows, labelled hundreds, underline milestone markers, and a keypad whose bottom row is `⌫ 0 ✓`.

**Architecture:**
- **Shell:** a new `Shell` layout component wraps the four tab routes (Today, Train, Learn, Reference). Screens outside the tabs and the run screens render without it.
- **Icons:** the existing `components/Icon` already embeds Lucide paths. It gains the icons this plan needs, so the app keeps one icon set with no new dependency.
- **Rules:** no game rule changes. The only core change is removing `keypadWideKeys` from `Profile`.

**Tech Stack:** SolidJS 1.9, @solidjs/router 0.16, SCSS modules + CSS custom properties, Vitest + @solidjs/testing-library (jsdom), Bun.

**Spec:** `docs/superpowers/specs/2026-12-12-design-refresh-design.md` (this change). The main spec is `docs/superpowers/specs/2026-12-11-spidrun-design.md`, and its §7 sets the visual direction.

## Global Constraints

- **Code style:** follow `CLAUDE.md`. That means double quotes, semicolons, 4-space indent, grouped imports, blank-line grouping, minimal comments, strict TypeScript with no `any`.
- **Rules live in core.** The UI never re-implements a rule.
- **Never block input during a run.**
  - Animate only `transform` and `opacity`.
  - Nothing covers the keypad, and nothing animates near the cursor or the next digit.
  - `prefers-reduced-motion` turns off the draw-in and the pop.
- **Tier colors:** 20 soft, 100 amber, 500 violet, 1000 white-gold. Use the existing `--tier-*` tokens.
- **Themes and width:** light and dark come from the tokens via `prefers-color-scheme`. Every screen works at 360 px.
- **Tests:** keep every `data-*` hook tests use, unless a task says otherwise. Hooks a task removes are migrated in the same task.
- **Icons:** the `Icon` component's Lucide paths (ISC) are the only icon source, and every icon is decorative (`aria-hidden`). The control around an icon carries its label.
- **Keypad:** input fires on `pointerdown` with `touch-action: manipulation`. A click counts only when `event.detail === 0` (keyboard or assistive tech).

## Review Focus

1. **A run screen must not show the shell.** A tab bar under the keypad would steal taps and space. Tested in Task 3.
2. **Deep links and reloads.** Opening `/train`, `/chunks` or `/reference` directly (SPA fallback) shows the shell with the right tab active. Tested in Task 3.
3. **Narrow top bar.**
   - At 360 px with a 4-digit streak, a 2-digit freeze count and a 4-digit threshold, the stats stay on one row as icon plus number, and the account button stays visible.
   - Checked at 360 px in the Task 7 walkthrough, plus a test that every stat renders its number.
4. **Long run divider labels.** At 3,500 digits the labels read 100…3,500 and stay aligned with their dividers. Tested in Task 6.
5. **Old profile docs with `keypadWideKeys`.** They still load. `sanitizeProfile` ignores the field, and nothing crashes. Tested in Task 1.

---

## File structure

- `packages/core/src/settings/profile.ts`: remove `keypadWideKeys`.
- `apps/web/src/components/Keypad/*`: bottom row `⌫ 0 ✓`; the wide layout is gone.
- `apps/web/src/components/Icon/Icon.tsx`: more icon names.
- `apps/web/src/components/Shell/{Shell.tsx,Shell.module.scss}`: new. Top bar, tab bar and an outlet.
- `apps/web/src/App.tsx`: tab routes nested under `Shell`, and a new `/train` route.
- `apps/web/src/screens/{Home,Train}.tsx` (+ scss): Today content and the new Train screen.
- `apps/web/src/screens/ChunkMap.tsx` (+ scss): the Learn path.
- `apps/web/src/components/RunHud/*`: the richer run top bar.
- `apps/web/src/components/DigitList/*`: the gutter, divider labels and underline markers.

---

### Task 1: Keypad bottom row and removal of the wide-keys setting

**Files:**
- Modify: `packages/core/src/settings/profile.ts`, `packages/core/test/profile.test.ts`
- Modify: `apps/web/src/components/Keypad/Keypad.tsx`, `Keypad.module.scss`; the `wideKeys` props in `screens/Ranked.tsx`, `screens/PracticeRun.tsx`, `screens/SequenceRun.tsx`; the wide-keys control in `screens/Settings.tsx`
- Test: `apps/web/test/keypad.test.tsx`, `apps/web/test/screens/settings.test.tsx`, plus the ranked and practice tests that asserted wide keys

**Interfaces:**
- Produces: `KeypadProps` no longer has `wideKeys`. `Profile` no longer has `keypadWideKeys`.

- [ ] **Step 1: Write the failing tests.**
  - `keypad.test.tsx` "places backspace and submit on the zero row": render with `onBackspace` and `onSubmit`. The Backspace, 0 and Submit buttons share the same `grid-row` style value (or `data-row="3"`), with Backspace in col 0 and Submit in col 2.
  - "a keypad without backspace or submit leaves both slots empty": exactly 10 buttons render.
  - `profile.test.ts` "ignores a stored keypadWideKeys": `sanitizeProfile({ ...valid, keypadWideKeys: true })` has no `keypadWideKeys` key.
  - `settings.test.tsx`: there is no "Wide" checkbox.
- [ ] **Step 2:** Run `bun run test && bun run test:web`. Expect the new tests to FAIL.
- [ ] **Step 3: Implement.**
  - Remove the field from `Profile`, `defaultProfile`, `sanitizeProfile` and the per-field normalizers.
  - Remove the wide layout and `data-wide` from Keypad. Backspace and Submit take row 3, col 0 and col 2.
  - Delete the wide-keys tests that no longer apply, and remove the prop from the three run screens and the Settings control.
- [ ] **Step 4:** Run `bun run test && bun run test:web && bun run typecheck && bun run lint`. Expect PASS.
- [ ] **Step 5:** Commit: `feat: keypad bottom row ⌫ 0 ✓, drop the wide-keys setting`.

### Task 2: Icon set

**Files:**
- Modify: `apps/web/src/components/Icon/Icon.tsx`
- Test: `apps/web/test/icon.test.tsx` (new)

**Interfaces:**
- Produces: `IconName` gains `home`, `dumbbell` (Train), `map` (Learn), `book-open` (Reference), `user` (account), `snowflake`, `target`, `heart`, `zap` (digits per second), `timer`, `trophy` (ranked), `calendar-check` (challenge), `shuffle` (sequence), `rotate-ccw` (review), `play`, `x` (quit) and `settings`. The existing names stay.

- [ ] **Step 1:** Write the failing test `icon.test.tsx` "renders every icon": for each name in an exported `ICON_NAMES: readonly IconName[]`, `<Icon name={n} />` renders an `svg[aria-hidden="true"]` with at least one `path`, `circle`, `rect` or `line`.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL (`ICON_NAMES` is undefined).
- [ ] **Step 3: Implement.**
  - Copy each icon's elements from Lucide at the version matching the existing paths.
  - Support `circle`, `rect` and `line` elements as well as `path`, by storing each icon as a list of `{ tag, attrs }`.
  - Keep the ISC attribution comment.
- [ ] **Step 4:** Run `bun run test:web && bun run lint`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): icons for the shell and run bar`.

### Task 3: App shell with the top bar and tab bar

**Files:**
- Create: `apps/web/src/components/Shell/Shell.tsx`, `Shell.module.scss`
- Modify: `apps/web/src/App.tsx`, `apps/web/src/components/Page/Page.tsx` (Page keeps its back link only for screens outside the shell)
- Test: `apps/web/test/shell.test.tsx` (new), `apps/web/test/app.test.tsx`

**Interfaces:**
- Consumes: `useAppState()` (`streak().current`, `streak().freezes`, `threshold()`, `user()`), `Icon`.
- Produces: `default function Shell(p: ParentProps): JSX.Element`.
  - The top bar is a `<header data-topbar>`. It holds streak, freezes and threshold items, each with `data-stat="streak" | "freezes" | "threshold"` and an `aria-label` such as "Streak 12 days". It also holds an account link to `/settings` with `aria-label="Account"`.
  - For an anonymous user, the account link shows a small dot and its label reads "Account, sign in to sync".
  - The tab bar is a `<nav data-tabbar aria-label="Main">` with links Today `/`, Train `/train`, Learn `/chunks` and Reference `/reference`. The active link gets `aria-current="page"`. Learn is active for `/chunks` and `/chunks/:n`.
- **Routes:** Today, Train, Learn (`/chunks`) and Reference are nested under `<Route component={Shell}>`. Everything else stays top-level and renders without the shell: `/ranked`, `/challenge`, `/sequence`, `/practice`, `/review`, `/chunks/:n`, `/settings` and `/signin`.

- [ ] **Step 1: Write the failing tests** in `shell.test.tsx`, rendering `App` in a MemoryRouter with `renderWithAppState`:
  - "shows the stats and the account link on Today": with streak 12, freezes 2 and threshold 1600, the `data-stat` items contain "12", "2" and "1600", and the Account link points to `/settings`.
  - "marks the active tab": at `/train`, the Train link has `aria-current="page"`. At `/chunks`, Learn has it.
  - "run screens have no shell" (Review Focus 1): at `/ranked`, `/practice` and `/challenge` there is no `[data-tabbar]` and no `[data-topbar]`.
  - "deep link to a tab shows the shell" (Review Focus 2): at `/reference`, both bars render.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - Add the Shell component and nest the routes.
  - Add a placeholder `screens/Train.tsx`. Task 4 fills it in.
  - The tab bar is fixed to the bottom, and its height plus `env(safe-area-inset-bottom)` is reserved as padding.
  - Move the guest banner into the account button's dot.
- [ ] **Step 4:** Run `bun run test:web && bun run typecheck && bun run lint`. Expect PASS. Update `home.test.tsx` and `app.test.tsx` where they asserted the old Home stats or banner.
- [ ] **Step 5:** Commit: `feat(web): app shell with top bar and tab bar`.

### Task 4: Today and Train screens

**Files:**
- Modify: `apps/web/src/screens/Home.tsx`, `Home.module.scss`
- Create: `apps/web/src/screens/Train.tsx`, `Train.module.scss`
- Test: `apps/web/test/screens/home.test.tsx`, `apps/web/test/screens/train.test.tsx` (new)

**Interfaces:**
- Consumes: `useAppState()` (`todaySummary()`, `threshold()`, `runs()`, `today()`, `chunks()`, `profile().frontier`, `loaded()`), core `chunkPercent`.
- **Produces, Home:**
  - A status line: "Done today" or "Not done yet".
  - A primary Ranked link to `/ranked` that shows the threshold.
  - A challenge card linking to `/challenge` that shows "Passed" or the attempt count.
  - A "Continue chunk N" card linking to `/chunks/N` that shows `chunkPercent` of the frontier chunk.
  - Home no longer has the stat tiles or the nine-button grid.
- **Produces, Train:** cards for Practice `/practice`, Sequence `/sequence` and Review `/review`, each with an icon, a title and a one-line description.

- [ ] **Step 1: Write the failing tests.**
  - `home.test.tsx`:
    - "Done today" still shows for the done state.
    - The Ranked link contains the threshold value.
    - With frontier 3 and chunk 3 at 40%, the continue card reads "Chunk 3" and "40%" and links to `/chunks/3`.
    - The challenge card shows "Passed" when `todaySummary().challengePassed`.
  - `train.test.tsx`: three links with the hrefs above.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement** both screens using the chunky pressable style from `mixins.scss`.
- [ ] **Step 4:** Run `bun run test:web && bun run lint`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): today and train screens`.

### Task 5: The Learn path

**Files:**
- Modify: `apps/web/src/screens/ChunkMap.tsx`, `ChunkMap.module.scss`
- Test: `apps/web/test/screens/chunks.test.tsx`

**Interfaces:**
- Consumes: the same data as today: tiles from 1 to `max(frontier, chunks with progress) + 1`, `chunkPercent`, and mastered = `chunkPercent === 100`.
- **Produces:**
  - A vertical path of round chunk buttons. Each is a link to `/chunks/N` with `aria-label="Chunk N, P%"`.
  - Each button shows N inside an SVG progress ring whose arc is P% of the circle.
  - The existing hooks stay: `data-frontier` on the frontier, a `data-mastered` hook for mastered chunks, and a `data-chunk={N}` hook.
  - Buttons sit on a gentle zig-zag, as horizontal offsets from a repeating pattern of five.
  - The "Set as frontier" action leaves the map. It already exists in the chunk detail.

- [ ] **Step 1: Write the failing tests.** Update `chunks.test.tsx`:
  - The map renders `[data-chunk]` links with the aria-labels above.
  - The ring for a 40% chunk has `data-percent="40"`.
  - The frontier has `data-frontier`.
  - Remove the map's set-frontier test, or move it to the chunk-detail tests if detail lacks one.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement.** Draw the ring as an SVG circle with `stroke-dasharray`, set from the percent.
- [ ] **Step 4:** Run `bun run test:web && bun run lint`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): learn path`.

### Task 6: Run top bar and digit list

**Files:**
- Modify: `apps/web/src/components/RunHud/RunHud.tsx`, `RunHud.module.scss`; `apps/web/src/components/DigitList/DigitList.tsx`, `DigitList.module.scss`; the run screens' top rows (`Ranked.tsx`, `PracticeRun.tsx`, `SequenceRun.tsx`), so Quit sits in the bar
- Test: `apps/web/test/runHud.test.tsx`, `apps/web/test/digitList.test.tsx`

**Interfaces:**
- **RunHud:**
  - Lives render as `Icon name="heart"`, one per slot with `data-life="full" | "spent"`. This replaces `data-pip`, and its tests migrate.
  - The count keeps `data-count` and `data-milestone`.
  - A pace item `data-dps` shows `dps` to one decimal plus "/s", with the `zap` icon. It is hidden while `timer === "end"` and the run hasn't ended, like the time.
  - The time item keeps `data-time`, with the `timer` icon.
  - When `data-milestone` is set, the count also gets a one-time scale pop, done as a CSS animation on `transform`.
- **DigitList:**
  - The "3." moves into a left gutter column shared by every line, so all lines start in the same column. `data-leading` is kept.
  - Each line after the first is preceded by a divider `<div data-divider={N}>` whose label reads the position the previous line ended at (100, 200, …). This replaces the plain dashed border.
  - A divider whose position is a 100-tier milestone the run has reached gets `data-reached`, which colors its label.
  - Milestone digits keep `data-tier`. Their style becomes a 2–3 px underline in the tier color, with no background chip and no glow.
  - For tiers 500 and 1000 the underline is a `::after` that animates `transform: scaleX(0 → 1)` once.

- [ ] **Step 1: Write the failing tests.**
  - `runHud.test.tsx`:
    - Three lives with one lost render two `[data-life="full"]` and one `[data-life="spent"]`.
    - `[data-dps]` reads "2.0/s" for 10 digits in 5 s.
    - With `timer: "end"`, neither `[data-time]` nor `[data-dps]` renders before `endedAt`.
  - `digitList.test.tsx`:
    - 250 entries render dividers labelled "100" and "200", and no divider before the first line.
    - Review Focus 4: 3,500 entries render 34 dividers, the last labelled "3400" (or "3,400" if the label is localized; pick one and assert it).
    - The first line's first digit and the second line's first digit share the same `offsetLeft` hook. In jsdom, assert the gutter element exists on every line (`[data-gutter]` count equals the line count).
    - `data-tier="100"` is still set on the 100th correct entry.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - Lay out lines as a two-column grid: a gutter of fixed width in `ch` (the "3." on the first line, empty on the others), then the digit groups.
  - Ranked, PracticeRun and SequenceRun put Quit in the same bar row as RunHud, as an icon button with `aria-label="Quit"`.
- [ ] **Step 4:** Run `bun run test:web && bun run typecheck && bun run lint`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): richer run bar, aligned digit rows, labelled hundreds, underline milestones`.

### Task 7: Walkthrough and screenshots

**Files:**
- Modify: any `.module.scss` the walkthrough shows needs fixing
- Screenshots go in the scratchpad, never the repo

- [ ] **Step 1:** Start the emulators (`bunx firebase emulators:start --only firestore,auth --project demo-spidrun`) and `VITE_USE_EMULATORS=true bun run dev`. Drive Chromium (`/usr/bin/chromium`) with a Playwright script kept in the scratchpad.
- [ ] **Step 2: Screenshots at 360×740 and 1280×800, in dark and light:**
  - Today, Train, Learn and Reference.
  - A ranked run at 120 digits, and a ranked run at 500 digits (the milestone moment).
  - A practice run in runway style, showing `⌫ 0 ✓`.
  - Review Focus 3: the top bar with streak 1234, freezes 12 and threshold 1600.
- [ ] **Step 3:** Fix what the screenshots show is broken (overflow, misalignment, contrast), then re-shoot.
- [ ] **Step 4:** Run `bun run test && bun run test:web && bun run lint && bun run build`. Expect PASS. Stop the emulators and dev server.
- [ ] **Step 5:** Commit: `style(web): design refresh polish`.
