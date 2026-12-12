# spidrun: design refresh (web)

Approved on 2026-12-12. A short design for a small change to the Plan 2 web app. The main spec, `2026-12-11-spidrun-design.md`, still governs everything not mentioned here.

## Intent

The owner found Home cluttered (nine buttons on one screen) and wants a layout like Duolingo's: a top bar with the daily stats and the account, a bottom tab bar, and content in between. Each screen gets its own simple icon. The run screen needs a richer top bar, rows of digits that line up, and milestone markers that feel satisfying without the glowing digit chips. The keypad's Backspace and Submit go on the bottom row, either side of 0.

## Goals

- **App shell.** A top bar shows the streak (flame), freezes (snowflake) and today's threshold (target), each with an icon. The account button sits at the top right and leads to Settings and sign-in. A bottom tab bar has the tabs Today, Train, Learn and Reference. Plan 4 adds a Progress tab later.
- **Today (Home).**
  - Today's status, one line.
  - A big Ranked button showing the threshold.
  - A Daily challenge card showing whether it's passed and the attempts.
  - A "Continue chunk N" card showing that chunk's percent.
- **Train.** Practice, Sequence and Review, as cards with icons.
- **Learn.** The chunk map, drawn as a vertical, Duolingo-style path of round chunk buttons. Each button has a progress ring, and the path marks mastered chunks and the frontier. Tapping a chunk opens the chunk detail. "Set as frontier" stays in the chunk detail.
- **Icons.** Every tab, card and action uses one consistent icon set.
- **Run top bar.** Lives are heart icons, filled or empty. The bar also shows the live digit count, digits per second, the timer (still hidden until the end when the timer setting is "end") and Quit.
- **Digit list.**
  - The leading "3." hangs in a left gutter, so every row starts in the same column.
  - Each dashed divider between hundreds is labelled with its position (100, 200, …).
  - The glowing chips are removed. A milestone digit gets a short underline in its tier color (20 soft, 100 amber, 500 violet, 1000 white-gold). Each 100 also colors that divider's label.
  - At 500 and 1000:
    - The underline draws itself in, and the count in the top bar pops and takes the tier color for about a second.
    - The existing haptic and sound play.
    - Nothing animates near the cursor or the next digit.
- **Keypad.** The bottom row is `⌫ 0 ✓` whenever Backspace or Submit is offered. A mode that has neither, such as classic ranked, leaves both slots empty. The fourth-column layout and the `keypadWideKeys` setting are removed.

## Non-goals

- Progress, profile and share screens. Those belong to Plan 4.
- Changes to any game rule.

## Anti-goals

- Anything that covers the keypad, blocks input, or moves the next digit's position.
- A cluttered top bar. If the bar is too narrow, the stats shrink to an icon plus a number.

## Constraints

- **Motion:** only `transform` and `opacity` are animated, and `prefers-reduced-motion` turns the draw-in and the pop off.
- **Tests:** the `data-*` hooks the tests use are kept or migrated together with their tests.
- **Display:** light and dark themes come from the existing tokens. The layout must work at 360 px.
- **Removing `keypadWideKeys`:** it leaves core's Profile, and `sanitizeProfile` ignores the field in old documents. Firestore docs that still carry it are harmless.

## Approaches

- **Icons.** Two options were considered:
  - Lucide (`lucide-solid`): a consistent, well-drawn set, and only the icons used get bundled.
  - Hand-drawn SVGs: no dependency, but uneven quality and more work.

  The owner left this choice to the builder, who picked Lucide.
- **Navigation.**
  - Option 1: a bottom tab bar with four tabs, with Settings behind the account button.
  - Option 2: a five-tab bar with Settings as a tab.

  The builder picked option 1, because Duolingo-style bars keep settings under the profile, and the fifth slot is saved for Progress.
- **Milestone marker.** Three options were considered:
  - A colored underline plus the divider label. This was picked: it stays visible when scrolling back and doesn't distract while typing.
  - Keeping the glowing chips. The owner rejected these as "meh".
  - A floating badge. Rejected because it moves things near the cursor.

## Left to the builder

Exact icons, spacing and sizes, tab-bar details (labels under icons, active state), how the Learn path winds, and the underline and pop timings, all within §7 of the main spec.
