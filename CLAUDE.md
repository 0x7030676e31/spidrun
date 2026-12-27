# spidrun

A Duolingo-style trainer for memorizing the digits of pi, for the web and Android, with Firebase sync and no backend code.

## Layout

- `core`: pure TypeScript game rules with no DOM. Every game rule lives here. UI code calls into it and never re-implements a rule.
- `web`: the Solid app for the web and Android. `src/account` is the only code that finishes a session or saves a run; screens read from it.
- `web/src/lib/screen.ts` and the mixins `desk` and `wide`: when a window is large enough for the bar at the left, and for a second column at the right. Every screen is laid out for a phone and for a large window.
- `web/site`: the public pages (home, `/pi-digits`, `/how-to-memorize-pi`, 404), filled in at build time. They look the same whatever the app's color or theme.
- `web/src/dev`: the dev tools: open any screen, play as made-up players, switch designs. Reached only behind `__DEV_UI__`, so the app that ships has none of it. New screens get a scene in `scenes.ts`; designs to choose from go in `designs.ts` until one is picked.
- `firebase`: Firestore security rules and their emulator tests.

## Commands

- `bun run lint`: Biome check. Use `bun run format` to apply fixes.
- `bun run typecheck`
- `bun run dev`: the web app with the dev tools.
- `bun run --cwd web android:dev`: the Android app with the dev tools, as `com.spidrun.app.dev` next to the real one. Needs `ANDROID_HOME` and `JAVA_HOME` (21).
- `bun run test`: Vitest, for core.
- `bun run test:web`: Vitest, for the web app.
- `bun run test:e2e`: the built app in a real Chromium. Run `bun run build` first.
- `bun run test:rules`: Firestore rules tests in the emulator. Needs Java.
- `bun run gen:pi`: regenerates `core/data/pi-100k.txt`.

## Code style

- Double quotes, semicolons always, 4-space indentation. Biome enforces these.
- Imports in two groups: external packages first (including `node:`), then a blank line, then local imports. Biome sorts them.
- Blank lines:
  - Related one-line declarations stay together with no blank lines between them, e.g. a run of short type aliases or constants.
  - Put a blank line between function bodies, multi-line declarations (interfaces, object types), and unrelated groups. Inside a function, separate logical steps with a blank line.
  - Do this by hand, because Biome keeps blank lines but doesn't add them.
- Comments only where needed. Code should explain itself through names and types. Comment what the code can't say: a non-obvious rule, a unit or format, a contract such as "returns the same object when nothing changed", or a note that helps you find your way around later. Don't restate the name.
- Strongly typed: strict TypeScript, no `any`, no non-null assertions unless they're justified.
- Digit positions are 1-indexed: digit 1 is the first digit after the decimal point.
