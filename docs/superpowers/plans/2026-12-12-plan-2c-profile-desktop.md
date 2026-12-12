# Profile, Settings, Theme, Transitions and Desktop Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a profile page behind the account button, make Settings a subpage with a theme switch, animate navigation, give the app a real desktop layout, and fix the live-site polish issues.

**Architecture:**
- **Core** gains a `theme` profile field and a `totalDigits` derivation.
- **Web:**
  - a Profile screen inside the shell
  - Settings moved into the shell
  - a theme module that sets `data-theme` on `<html>`
  - a transitions module that wraps router navigation in `document.startViewTransition`
- **Shell markup:** one Shell DOM restyled by CSS grid at ≥ 1024 px. The same tab nav becomes the sidebar, and the same top bar becomes the right rail's stats card, so nothing renders twice.

**Tech Stack:** Bun workspaces, TypeScript strict, SolidJS 1.9.20, @solidjs/router 0.16.3, SCSS modules, Vitest + jsdom + @solidjs/testing-library, Biome.

**Spec:** `docs/superpowers/specs/2026-12-12-profile-desktop-design.md` (owner-approved). Background: `docs/superpowers/specs/2026-12-12-design-refresh-design.md`, and main spec §6.6.

## Global Constraints

- **Code style:** root `CLAUDE.md` rules (double quotes, semicolons, 4-space indent, blank-line grouping, minimal comments, strict types, no `any`, 1-indexed digit positions).
- **Game rules live in `packages/core`.** New derivations are core functions with tests, and the UI only calls them.
- **No new runtime dependency.** Icons come from the existing `Icon` component (Lucide paths; add `settings` exists, add others the same way if needed).
- **Theme values:** `"system" | "dark" | "light"`, default `"system"`. localStorage key `spidrun:theme`.
- **Desktop breakpoint:**
  - 1024 px: the sidebar appears and the tab bar goes away.
  - 1280 px: the right rail appears. Between 1024 and 1279 px the top bar stays as a slim bar over the center column.
  - Center column max 720 px, sidebar 240 px, rail 320 px.
- **Transitions:**
  - Tab-to-tab cross-fade is 150–200 ms. Deeper means slide in from the right, shallower slide back.
  - None under `prefers-reduced-motion: reduce`, and instant where the API is missing.
- **Copy:**
  - The guest name is "Guest". The name fallback is "Player".
  - Prompts: "Set a goal", "Goal reached, set a new one" and "N digits to go".
  - The account button label is "Profile", or "Profile, sign in to sync" for guests.
- **Never delay input:** a run screen accepts keys as soon as it renders.

## Review Focus

1. **Theme `system` while the OS switches dark↔light with the app open:** the colours follow live without a reload. This is CSS-driven, covered by Task 2's token selector test.
2. **Reduced motion, or a browser without View Transitions:** navigation still happens, instantly, and `startViewTransition` is never called. Covered in Task 5.
3. **A transition interrupted by a second navigation** (double tap on two tabs): the app ends on the second route. Covered in Task 5.
4. **Reference jump near the end of pi at a narrow width:** jumping to digit 100000 at 360 px shows that digit's row, because the row length varies. Covered in Task 7.
5. **A signed-in user whose provider gives no display name** (GitHub): the profile shows the email name or "Player", never "null" or blank. Covered in Task 3.

---

### Task 1: Core: theme field and total digits

**Files:**
- Modify: `packages/core/src/settings/profile.ts` (also delete the stale `/** Backspace and Submit span wider than a digit key. */` comment on `inputStyle`)
- Create: `packages/core/src/stats/totals.ts`, export from `packages/core/src/index.ts`
- Test: `packages/core/test/profile.test.ts`, `packages/core/test/totals.test.ts`

**Interfaces:**
- Produces:
  - `export type Theme = "system" | "dark" | "light";`
  - `Profile.theme: Theme`, defaulting to `"system"`
  - `totalDigits(runs: readonly RunRecord[]): number`

- [ ] **Step 1: Failing tests.**
  - `sanitizeProfile({...full, theme: "light"}).theme === "light"`
  - a missing theme and `theme: "blue"` both give `"system"`
  - `totalDigits([])` is 0
  - `totalDigits` of runs with `digits` 120, 0 and 35 in modes ranked, practice and sequence is 155
- [ ] **Step 2:** `bun run test`. Expected: FAIL, because neither exists.
- [ ] **Step 3:** Implement both. `totalDigits` sums `RunRecord.digits` (correct digits only).
- [ ] **Step 4:** `bun run test && bun run typecheck`. Expected: PASS. Fix any web test fixtures that build a full `Profile` literal.
- [ ] **Step 5:** Commit `feat(core): theme setting and total digits typed`.

### Task 2: Theme switching

**Files:**
- Create: `apps/web/src/lib/theme.ts`
- Modify:
  - `apps/web/src/styles/tokens.scss`
  - `apps/web/index.html` (inline pre-paint script; the `theme-color` metas)
  - `apps/web/src/state/AppState.tsx`: an effect that applies `profile().theme`
  - `apps/web/src/screens/Settings.tsx`: a Theme `Select`, label "Theme", options System, Dark and Light
- Test: `apps/web/test/theme.test.ts`, `apps/web/test/screens/settings.test.tsx`

**Interfaces:**
- Consumes: `Theme` from Task 1.
- Produces:
  - `applyTheme(theme: Theme): void`. It sets `document.documentElement.dataset.theme`, writes localStorage `spidrun:theme` through `lib/storage` (add `readString`/`writeString` helpers next to the list ones), and updates `meta[name="theme-color"]`.
  - `storedTheme(): Theme`. Reads the stored value, `"system"` when missing or invalid.

- [ ] **Step 1: Failing tests.**
  - `applyTheme("light")` sets `data-theme="light"` and stores `"light"`.
  - `storedTheme()` returns `"system"` for a stored `"x"`.
  - Settings shows a "Theme" select, and choosing Dark calls `updateProfile` with `{ theme: "dark" }`.
  - Tokens: read `tokens.scss` as text and assert it contains both the `:root[data-theme="light"]` selector and `@media (prefers-color-scheme: light)` scoped to `:root[data-theme="system"]` (Review Focus 1).
- [ ] **Step 2:** `bun run test:web`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Light tokens apply to `:root[data-theme="light"]`, and inside `@media (prefers-color-scheme: light)` to `:root[data-theme="system"], :root:not([data-theme])`. Use one SCSS mixin for the token list so it isn't duplicated.
  - The inline script in `index.html` reads `spidrun:theme` and sets `data-theme` before the module script. Wrap it in try/catch and fall back to `"system"`.
- [ ] **Step 4:** `bun run test:web && bun run typecheck && bun run lint`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): dark, light or system theme`.

### Task 3: Profile page and the account button

**Files:**
- Create:
  - `apps/web/src/screens/Profile.tsx` and `Profile.module.scss`
  - `apps/web/src/components/Character/Character.tsx`: the placeholder figure as inline SVG; props `size: number`; `aria-hidden`
  - `apps/web/src/lib/displayName.ts`
- Modify:
  - `apps/web/src/state/AppState.tsx`: `AppUser` gains `displayName: string | null; email: string | null; provider: Provider | null`, filled from the Firebase user (`providerData[0].providerId` maps to `"google"`/`"github"`)
  - `apps/web/src/App.tsx`: `/profile` under the Shell route
  - `apps/web/src/components/Shell/Shell.tsx`: the account link goes to `/profile` and shows `Character` at 32 px
- Test: `apps/web/test/screens/profile.test.tsx`, `apps/web/test/displayName.test.ts`, `apps/web/test/shell.test.tsx`

**Interfaces:**
- Consumes: `totalDigits` (Task 1), `goalProgress(best, goal, chunks)` (existing core), `app.streak()`, `app.allTimeBest()`, `app.chunks()`, `app.profile().frontier`.
- Produces:
  - `displayNameOf(user: AppUser | null): string`. Guest or null gives "Guest". Otherwise displayName, then the email local part, then "Player".
  - Route `/profile`.
  - `Character` component.

- [ ] **Step 1: Failing tests.**
  - **displayName:**
    - `{isAnonymous:false, displayName:null, email:"ada@x.io"}` gives "ada"
    - both null gives "Player" (Review Focus 5)
    - an anonymous user gives "Guest"
  - **Profile:**
    - Renders a heading with the name, and the provider line "Signed in with GitHub".
    - Shows stat values for best, current streak, longest streak, total digits and chunks mastered (`[data-stat="best"]` etc. with their numbers).
    - With goal 3500 and best 350, shows "3150 digits to go" and two `[data-goal-bar]` with `data-percent` "10" and the chunks percent.
    - With no goal, shows "Set a goal".
    - With best ≥ goal, shows "Goal reached, set a new one".
    - For a guest, shows a link "Sign in to keep your runs" to `/signin`.
    - A gear link with `aria-label="Settings"` goes to `/settings`.
  - **Shell:**
    - The account link's href is `/profile` and its label is "Profile" (guest: "Profile, sign in to sync").
    - On `/profile` no tab has `aria-current`.
- [ ] **Step 2:** `bun run test:web`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Profile layout: header (Character 96 px, name, provider line, gear), stats grid (reuse the `stat-grid` mixin), goal card.
  - The goal editor is inline: number input plus Save. It moves here in Task 4. For now the prompts are text.
- [ ] **Step 4:** `bun run test:web && bun run typecheck && bun run lint`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): profile page`.

### Task 4: Settings becomes a subpage; goal and account move to Profile

**Files:**
- Modify:
  - `apps/web/src/screens/Settings.tsx`: remove the goal field and the account section
  - `apps/web/src/screens/Profile.tsx`: the inline goal editor with the existing goal validation and messages moved from Settings, plus Sign out
  - `apps/web/src/App.tsx`: `/settings` under the Shell route
  - `Page` usage in Settings: `back={{ href: "/profile", label: "Profile" }}`
- Test: `apps/web/test/screens/settings.test.tsx`, `apps/web/test/screens/profile.test.tsx`

**Interfaces:**
- Consumes: Task 3's Profile and the existing goal-saving logic from Settings (move it, don't duplicate it).

- [ ] **Step 1: Failing tests.**
  - Settings has no "Goal" field and no "Sign out" button.
  - Its back link reads "Profile" with href `/profile`.
  - It renders inside the shell (the `[data-tabbar]` nav is present).
  - Profile: "Set a goal" opens the editor; entering 3500 and Save calls `updateProfile` with `{ goal: 3500 }`. An invalid value shows the same message Settings used.
  - Profile for a signed-in user shows "Sign out", which calls the existing sign-out path.
  - Move the existing sign-out, guest-link and goal tests from settings.test into profile.test, rather than deleting them.
- [ ] **Step 2:** `bun run test:web`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `bun run test:web && bun run typecheck && bun run lint`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): settings as a profile subpage`.

### Task 5: Navigation transitions

**Files:**
- Create: `apps/web/src/lib/transitions.ts`, `apps/web/src/styles/transitions.scss` (imported once globally)
- Modify: `apps/web/src/App.tsx` (or Shell) to install the navigation hook
- Test: `apps/web/test/transitions.test.tsx`

**Interfaces:**
- Produces:
  - `routeDepth(path: string): number`:
    - `/`, `/train`, `/chunks`, `/reference` and `/profile` give 0.
    - `/settings`, `/chunks/:n`, `/practice`, `/sequence`, `/review`, `/challenge`, `/ranked` and `/signin` give 1.
    - Unknown paths give 0.
    - Run screens render on their setup page's own path (starting a run is not a navigation), so they have no depth of their own. Opening `/ranked` from Today slides in like any depth-1 page. This refines the spec's "run screens fade" and is ledgered as a ruling.
  - `transitionKind(from: string, to: string): "fade" | "forward" | "back"`: equal depth fades, deeper is forward, shallower is back.
  - `installViewTransitions(): void`, called inside the router:
    - Uses `useBeforeLeave`. When `document.startViewTransition` exists and reduced motion is off:
      1. prevent the default and set `document.documentElement.dataset.nav` to the kind
      2. call `startViewTransition(() => { e.retry(true); return a promise resolved on the next animation frame })`
    - Otherwise it does nothing.

- [ ] **Step 1: Failing tests.**
  - **Pure:**
    - `transitionKind("/", "/train")` is "fade"
    - `("/profile", "/settings")` is "forward"
    - `("/chunks/3", "/chunks")` is "back"
    - `("/nope", "/")` is "fade"
  - **With a stub `document.startViewTransition`** that runs its callback, rendered in the App with a memory router:
    - Clicking the Train tab calls the stub once, sets `data-nav="fade"`, and lands on `/train`.
  - **Reduced motion** (stub `matchMedia` to match `(prefers-reduced-motion: reduce)`): clicking Train does not call the stub and still lands on `/train` (Review Focus 2).
  - **No API** (stub removed): navigation lands on `/train` (Review Focus 2).
  - **Two quick navigations** (Train then Learn, before the first stub callback resolves): the app ends on `/chunks` (Review Focus 3).
- [ ] **Step 2:** `bun run test:web`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - CSS: `::view-transition-old(root)` and `::view-transition-new(root)` keyframes per `html[data-nav="fade|forward|back"]`.
  - The tab nav and top bar get `view-transition-name` so they hold still while content moves.
  - Everything sits inside `@media (prefers-reduced-motion: no-preference)`.
- [ ] **Step 4:** `bun run test:web && bun run typecheck && bun run lint`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): animated navigation`.

### Task 6: Desktop shell and desktop run layout

**Files:**
- Modify:
  - `apps/web/src/components/Shell/Shell.tsx` and `.module.scss`
  - `apps/web/src/styles/mixins.scss` (`run`, `run-top`)
  - the run screens' markup where a wrapper is needed: `Ranked.tsx`, `PracticeRun.tsx`, `SequenceRun.tsx`
- Test: `apps/web/test/shell.test.tsx`

**Interfaces:**
- Consumes: `Character` (Task 3), `goalProgress`, `displayNameOf`.
- Produces, in the Shell DOM (rendered once, restyled by CSS):
  - **Tab nav** `[data-tabbar]`. It gains a wordmark `[data-wordmark]` "spidrun" and a Profile item linking to `/profile`, both hidden below 1024 px.
  - **Top bar** `[data-topbar]`, unchanged.
  - **Profile card** `<a data-rail-profile href="/profile">` with Character, name and a goal bar. It is hidden below 1280 px and not rendered on `/profile`. With no goal it shows "Set a goal".

- [ ] **Step 1: Failing tests.**
  - `[data-tabbar]` contains `[data-wordmark]` and a link to `/profile`.
  - On `/`, `[data-rail-profile]` exists with href `/profile` and the name.
  - On `/profile` it doesn't exist.
  - There is exactly one `[data-stat="streak"]` in the document (nothing duplicated).
  - Select by data attributes in these tests, because the sidebar's "Profile" link and the account button share a destination.
- [ ] **Step 2:** `bun run test:web`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Shell grid:**
    - From 1024 px: columns `240px 1fr`. The nav sits in column 1 (full height, sticky, vertical list), and the top bar is a slim bar over column 2.
    - From 1280 px: columns `240px 1fr 320px`. The top bar moves to column 3, row 1, styled as a card. The profile card sits in column 3, row 2, and main spans column 2.
    - Main content max width 720 px.
  - **Run layout:**
    - From 1024 px, `.run` becomes a grid with areas `"top top" "body pad"` and columns `minmax(0,1fr) auto`. The keypad goes in `pad`, vertically centred.
    - The digit list or prompt fills `body`. The page max width grows to about 1200 px.
- [ ] **Step 4:** `bun run test:web && bun run typecheck && bun run lint`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): desktop layout`.

### Task 7: Polish: number inputs, Learn nodes, Reference rows

**Files:**
- Modify:
  - global styles: `apps/web/src/styles/global.scss` or the file holding base element rules
  - `apps/web/src/screens/ChunkMap.module.scss`
  - `apps/web/src/screens/Reference.tsx` and `.module.scss`
- Create: `apps/web/src/lib/rowLength.ts`
- Test: `apps/web/test/rowLength.test.ts`, `apps/web/test/screens/reference.test.tsx`

**Interfaces:**
- Produces: `digitsPerRow(widthPx: number, charPx: number, group: number): number`.
  - A row needs a 6ch label gutter, then groups of `group` digits each followed by a 1ch gap.
  - Result: `max(1, floor((widthPx / charPx − 6) / (group + 1))) × group`, capped at 100.

- [ ] **Step 1: Failing tests.**
  - `digitsPerRow(1000, 10, 10)` is 80, `digitsPerRow(5000, 10, 10)` is 100, and `digitsPerRow(100, 10, 10)` is 10.
  - **Reference** with a stubbed row length of 30, a known pi string, and the row length passed through a `rowLength` prop override for tests:
    - Row labels read 1, 31, 61.
    - The first row's gutter holds "3.".
    - Jumping to 100000 renders the row containing digit 100000, labelled with `floor((100000−1)/30)×30+1` = 99991 (Review Focus 4).
- [ ] **Step 2:** `bun run test:web`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Number inputs:** a global rule hides `::-webkit-inner-spin-button` and `::-webkit-outer-spin-button` and sets `appearance: textfield` on `input[type="number"]`.
  - **Learn nodes:** centre the ring on the disc. The ring's centre is the disc's centre, excluding the pressed-edge shadow; move the shadow into a `box-shadow` that doesn't change the box, or offset the ring by the edge height.
  - **Reference:**
    - A ResizeObserver on the list measures width. `charPx` comes from a hidden 10-char probe.
    - `rowLength = digitsPerRow(...)`, falling back to 100 where ResizeObserver is missing.
    - Virtualisation and jump use `rowLength` instead of `LINE_DIGITS`.
    - "3." goes in row 1's label gutter.
- [ ] **Step 4:** `bun run test:web && bun run typecheck && bun run lint`. Expected: PASS.
- [ ] **Step 5:** Commit `fix(web): number inputs, centred learn nodes, reference rows fit the width`.

### Task 8: Walkthrough and screenshots

**Files:** any `.module.scss` the walkthrough shows needs fixing. Screenshots go in the scratchpad only.

- [ ] **Step 1:** Start the emulators and the dev server as in plan 2b, Task 7, and drive Chromium with Playwright.
- [ ] **Step 2: Screenshots** at 360×740, 1280×800 and 1920×1080, in dark and light:
  - Today, Profile (guest, and with a goal), Settings, Learn and Reference
  - a ranked run at 120 digits
  - a practice run in runway style
  - Also take one mid-transition frame, about 80 ms after clicking a tab, at 1920 in dark, to confirm the animation runs.
- [ ] **Step 3:** Fix overflow, misalignment or contrast the shots reveal, then re-shoot.
- [ ] **Step 4:** `bun run test && bun run test:web && bun run lint && bun run build`. Expected: PASS. Stop the servers.
- [ ] **Step 5:** Commit `style(web): profile and desktop polish`.
