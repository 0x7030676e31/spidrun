# Profile, settings page, theme, transitions and a desktop layout

Approved direction from the conversation of 2026-12-12. It builds on the design refresh (`2026-12-12-design-refresh-design.md`) and the main spec (`2026-12-11-spidrun-design.md`, §6.6 Profile).

## Intent

- **Profile.** The account button at the top right should open a profile about *you*: your progress, your goal and your character. Today it opens Settings.
- **Settings.** It becomes its own page, reached from the profile.
- **Feel.** Screens should move into each other smoothly, and you choose dark or light yourself.
- **Desktop.** On a PC the app should have a layout made for a wide screen, not a stretched phone app.
- **Polish.** Fix the small issues the owner saw on the live site.

The owner uses it on a phone and on a 1920×1080 desktop.

## Goals

1. **Profile page** at `/profile`, opened by the account button. It lives inside the shell, so the tabs stay visible. It contains:
   - **Header:**
     - a placeholder character (see below)
     - the display name (for guests, "Guest")
     - how you're signed in: Google, GitHub or guest
     - a gear link to Settings
   - **Account:** for guests, "Sign in to keep your runs" (links to `/signin`). When signed in, "Sign out". Both move here from Settings.
   - **Stats**, from main spec §6.6:
     - all-time best (ranked)
     - current streak and longest streak
     - total digits typed, the sum of every run's typed digits in every mode
     - a chunk summary: chunks mastered, and the frontier chunk
   - **Goal:**
     - Set or edit the target digit count here. It moves from Settings.
     - Two bars: all-time best as a percentage of the goal, and chunks mastered as a percentage of the chunks needed to reach the goal (`ceil(goal / chunk size)`, chunk size from core).
     - "N digits to go".
     - When best ≥ goal, the bars are full and a "Goal reached, set a new one" prompt opens the editor.
     - With no goal set, a "Set a goal" prompt.
2. **Placeholder character.**
   - One fixed, simple illustrated figure, drawn as inline SVG in the app's colours, about 96 px on the profile.
   - The small account button in the top bar shows the same figure.
   - No picker, no stored field, no behaviour. The owner wants characters that follow and grow with you **later**; this only reserves the place.
3. **Settings page** at `/settings`, inside the shell (see Calls below), with a back link to Profile. It keeps every current setting except sign-in/out and the goal, which move to Profile. It gains a **Theme** setting: System (default), Dark, Light.
4. **Theme.**
   - The `Profile` type in core gets `theme: "system" | "dark" | "light"`. `sanitizeProfile` defaults a missing or unknown value to `"system"`.
   - The web app sets `data-theme` on `<html>`. The light tokens apply for `data-theme="light"`, or for `"system"` when the OS prefers light. The `theme-color` meta follows.
   - **No flash on load.** The last chosen theme is mirrored to `localStorage`, and a tiny inline script in `index.html` applies it before first paint. The synced profile is still the source of truth.
5. **Transitions.**
   - Navigation animates with the browser's View Transitions API (`document.startViewTransition`), wrapped around router navigation:
     - switching tabs is a short cross-fade, about 150–200 ms
     - opening a deeper page (Profile → Settings, Learn → a chunk, Train → Practice) slides it in from the right
     - going back slides it the other way
   - Browsers without the API navigate instantly.
   - `prefers-reduced-motion: reduce` turns all of it off.
   - Transitions must never delay input: a run screen accepts keys as soon as it renders.
6. **Desktop layout** (≥ 1024 px viewport width):
   - **Left sidebar**, fixed, about 240 px:
     - the wordmark "spidrun"
     - the four tabs as icon plus label (Today, Train, Learn, Reference)
     - Profile at the bottom, with the small character
     - the active item highlighted as on the tab bar
   - The bottom tab bar is hidden at this width.
   - **Center column:** the screen's content, max about 720 px, centred in the space between the rails.
   - **Right rail**, about 320 px:
     - the top-bar stats (streak, freezes, today's threshold) as a card
     - a small profile card (character, name, goal bar) that opens `/profile`
     - Signed-out guests see the sign-in nudge there.
     - The top bar is hidden at this width.
   - Between 1024 and about 1280 px the right rail may be dropped, its stats moving into a slim top bar over the center column (builder's call on the exact breakpoint).
   - **Run screens on desktop:** still no shell.
     - The run bar spans the top.
     - The digit list takes a wide main column (full 100-digit lines fit where the width allows).
     - The keypad sits in a column to the right, still clickable.
     - Typing on the physical keyboard is the main input there.
   - Below 1024 px the phone layout stays as it is. Its content max width can grow a little (to about 720 px) on tablets.
7. **Polish fixes seen on the live site:**
   - **Number inputs** show no spinner arrows anywhere. Hide the webkit inner and outer spin buttons, and use `appearance: textfield`.
   - **Learn path nodes:** the coloured disc is centred in its progress ring. Today the pressed-button bottom shadow shifts it up inside the ring; the ring must be centred on the disc's visual centre.
   - **Reference:**
     - No horizontal overflow at any width. Rows hold as many whole groups of 10 as fit the width, measured with a ResizeObserver, instead of a fixed 100 digits.
     - Each row's label is the position of its first digit.
     - The "3." sits in the row gutter of the first row, like the run digit list, instead of floating above the box.
     - Jump to digit and the row virtualisation keep working with the variable row length.

## Non-goals

- Characters that react, follow you, grow or unlock; a character picker.
- Share images, public profiles, and the Progression tab (main spec §6.7). Profile links nowhere beyond Settings and sign-in.
- Any change to game rules, scoring or the streak.

## Anti-goals

- A desktop that is just the phone layout made wider.
- An animation that holds back a keypress or makes navigation feel slower than without it.
- A flash of the wrong theme on load.

## Constraints

- Everything in the root `CLAUDE.md`. Game rules live in `packages/core`. Any new derivation, such as total digits typed or chunks needed for a goal, is a pure function in core with tests; the UI only calls it.
- SolidJS 1.9, @solidjs/router 0.16, SCSS modules and Vitest/jsdom, as now. No new runtime dependency: View Transitions is a browser API.
- Use the existing `Icon` component (Lucide paths) for any new icon, such as the gear.
- The existing walkthrough approach applies: Playwright screenshots at 360×740 and 1920×1080 (plus 1280×800), dark and light.

## Approaches considered

- **A. A dedicated desktop layout. Chosen by the owner.** The tabs become a left sidebar, and stats and profile move to a right rail. Run screens put the keypad beside a wide digit list. It's more work, but it's what "a layout dedicated to PC" asks for.
- **B. The same layout, wider.** The content stretches and the tabs move into the top bar on large screens. It's cheaper, but it still reads as a stretched phone app.
- **Transitions: View Transitions API** (chosen, builder-confirmed) over a JS animation library. It adds no dependency, older browsers degrade to instant navigation, and reduced motion is easy to honour.

## Decisions made by the assistant (owner may correct)

- Profile is a shell route, so the tabs stay visible, and none of the four tabs is active on it.
- Goal editing moves from Settings to Profile. Sign-in and sign-out move to Profile.
- The display name comes from the auth provider; guests show "Guest".
- The theme is a synced profile field mirrored to `localStorage`, to avoid a flash on load.
- The desktop breakpoint is 1024 px. The right rail may collapse into a slim top bar below about 1280 px.

## Calls made after the builder check

These are the assistant's calls. The owner may correct them.

- **Run screens.** The desktop run layout applies to every screen that shows a keypad: Ranked, PracticeRun (including chunk drills, which are practice runs), SequenceRun and Challenge.
  - It is one shared run layout: bar on top, content column, keypad column to the right.
  - Screens without a keypad (Results, Review setup) use the normal page layout.
- **Total digits typed** is the sum of `RunRecord.digits`, which counts correct digits, over all runs in every mode. Wrong attempts don't count. It is a core function with tests.
- **Profile and Settings on desktop.** Settings moves inside the shell, so on desktop it gets the sidebar and the right rail; on the phone it gets the tab bar. It keeps a back link to Profile. On `/profile` the right rail drops its profile card and keeps the stats card.
- **The goal editor is inline on Profile.** The "Set a goal" and "Goal reached" prompts open it in place. The rail's goal bar only links to `/profile`.
- **Display name fallback:** the auth display name, then the email's part before "@", then "Player". Guests are "Guest". The sign-in line names the first linked provider: Google or GitHub.
- **Slide direction** comes from a route depth table:
  - depth 0: the four tabs and `/profile`
  - depth 1: `/settings`, `/chunks/:n`, and the setup pages `/practice`, `/sequence`, `/review`, `/challenge`, `/ranked`
  - Run screens fade instead of sliding.
  - Deeper means slide in from the right, shallower means slide back, and equal depth means cross-fade. Browser back and forward follow the same table.

## Left to the builder

- The exact illustration of the placeholder character. Keep it simple and friendly, in the app's palette, and not resembling any existing mascot.
- Exact transition timings and easing within the ranges above.
- The visual design of the profile stat cards and goal bars, consistent with the design refresh (ModeCard style, tier colours).
