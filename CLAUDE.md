# spidrun

A Duolingo-style trainer for memorizing the digits of pi, for the web and Android, with Firebase sync and no backend code.

- Spec: `docs/superpowers/specs/2026-12-11-spidrun-design.md`
- Plans: `docs/superpowers/plans/`

## Layout

- `packages/core`: pure TypeScript game rules with no DOM. Every game rule lives here. UI code calls into it and never re-implements a rule.
- `firebase`: Firestore security rules and their emulator tests.

## Commands

- `bun run lint`: Biome check. Use `bun run format` to apply fixes.
- `bun run typecheck`
- `bun run test`: Vitest, for core.
- `bun run test:rules`: Firestore rules tests in the emulator. Needs Java.
- `bun run gen:pi`: regenerates `packages/core/data/pi-100k.txt`.

## Code style

- Double quotes, semicolons always, 4-space indentation. Biome enforces these.
- Imports in two groups: external packages first (including `node:`), then a blank line, then local imports. Biome sorts them.
- A blank line between function bodies, between unrelated type or interface declarations, and between other unrelated top-level blocks. Inside a function, separate logical steps with a blank line. Do this by hand, because Biome keeps blank lines but doesn't add them.
- Digit positions are 1-indexed: digit 1 is the first digit after the decimal point.
