# Plan 1: Core game logic and Firestore rules

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `@spidrun/core`, the pure TypeScript package that holds every spidrun game rule:
- pi digits
- the run engine (lives, input styles, practice)
- milestones, stats and splits
- sequence and daily challenge
- days and streaks
- chunks and review
- keypad layouts

Also build the Firestore security rules and a CI workflow.

**Architecture:**
- The engine is a set of pure reducers: `step(pi, state, action) → state`, with every observable effect appended to `state.events`. The UI in Plan 2 renders state and reacts to new events. It never re-implements a rule.
- Day summaries and streaks are pure functions over append-only `RunRecord`s.
- Firestore rules restrict all access to `users/{uid}/**` for the owner only.

**Tech Stack:** Bun workspaces, TypeScript (strict), Vitest run through Bun, Biome, firebase-tools, @firebase/rules-unit-testing, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-11-spidrun-design.md`

**Later plans** (each written after the previous one is built):
- Plan 2: web app, with modes UI and sync
- Plan 3: Android, with Capacitor, widgets, notifications and the release workflow
- Plan 4: progression, profile, recap and share cards, plus the deploy workflow

## Global Constraints

- **Digit indexing:** digit 1 is the first digit after the decimal point. In `3.1415…`, digit 1 is `1`, and the leading `3` is never counted or typed.
- **Pi data:** 100,000 digits.
- **Lives:** ranked runs and complete-the-sequence runs have **3 lives**. The daily challenge, practice, learn and review runs have **no lives**.
- **Classic wrong-digit lockout:** about **800 ms**, applied only when lives are in play.
- **Runway** (when lives are in play): digits before the first error are accepted, the error costs one life, and the rest of the buffer is discarded.
- **Milestones** fall on every 20 / 100 / 500 / 1000 correct digits. The highest tier that divides the count wins.
- **Splits:** one split every 100 digits.
- **Daily challenge:**
  - 20 prompts, each showing 10 digits and asking for the next 10
  - passed at ≥ 80% (≥ 16 of 20 prompts fully correct), with no lives
  - window is digits 1..⌊best/2⌋, or digits 1..100 while best < 40
- **Done for today:** a ranked run with `digits ≥ max(1, ceil(referenceBest × 0.5))`, OR a passed challenge. Each run stores the threshold that applied when it was played.
- **Streak freezes:** earn 1 for every 7 done days, hold at most 2, and one is spent automatically on a missed day.
- **Day key:** the local calendar date, `YYYY-MM-DD`.
- **Chunks:** 100 digits each, with default groups of 10.
  - A group is mastered after 3 clean passes in a row, and an unclean pass resets it.
  - Changing a chunk's breaks resets that chunk's progress.
  - Only learn/review runs, or practice runs aimed at a chunk, count toward mastery.
  - Ranked runs never count toward mastery and never change chunk progress.
- **All-time best:** only ranked runs set it. It's shared between classic and runway.
- **No public data:** Firestore access is allowed only where `request.auth.uid == uid`.
- **Ranked timing:**
  - **Idle timeout:** default 300,000 ms (5 min). The run ends with reason `idle`, and `endedAt` is set to the last input time.
  - **Hard cap:** 21,600,000 ms (6 h). The run ends with reason `timeLimit`.
- **Day attribution:** a run belongs to the day it **started** on, computed as `dayKeyFor(start, rolloverHour)`, where `rolloverHour` is in 0..4 and defaults to 0. Before `rolloverHour`, a time counts as the previous calendar day.
- **Storage:**
  - Runs are encoded with `encodeRun`/`decodeRun` as a version byte plus varints, with delta-encoded splits (in centiseconds) and mistakes, in base64url.
  - They're stored in `users/{uid}/log/{YYYY-MM}` as `{ runs: string[] }`, appended with `arrayUnion`.
  - Everything else is derived from the log.
- **Code style:**
  - Biome: double quotes, semicolons always, 4-space indent.
  - Imports are grouped: external, then a blank line, then local.
  - A blank line between function bodies and between unrelated declarations, followed by hand where Biome can't enforce it.
- **Tooling:** Bun 1.4+ (`bun.lock`), Node 22 in CI for firebase-tools, and JDK 21 for the emulator in CI.

## Review Focus

1. **A brand-new user with best = 0.** The done threshold must be 1, not 0, so an empty run never counts. The challenge window must be 1..100. Tests are in Task 6 (`doneThreshold`) and Task 5 (`dailyChallengePrompts` with best 0).
2. **Taps during the lockout window.** These must be ignored silently: no life lost, no wrong count, no event. A double-tap on the wrong key must not burn 2 lives. Test is in Task 2.
3. **Reaching the last available digit**, at `endDigit` or at the 100,000th digit. The run must end with `reachedEnd`, not throw. Test is in Task 2 (`endDigit`).
4. **Day keys across DST and month or year edges.** `addDays` must not skip or repeat a day on DST changes, so arithmetic is done on UTC dates parsed from the key. Test is in Task 6.
5. **Practice backspace at the start position, and a runway submit with an empty buffer.** Both must be no-ops, never a negative cursor. Tests are in Task 3.

Also covered: an idle run's `endedAt` must be the last input time, not the tick time that noticed the idleness (Task 2). And a codec round-trip must be lossless at the edges: no splits, 0 mistakes, `lives: null`, positions near 100,000 (Task 9).

---

## File structure

```
package.json                 root: workspaces, scripts (lint, typecheck, test, test:rules), devDeps
biome.json
CLAUDE.md                    code style + project conventions
tsconfig.base.json
firebase.json                emulator config → firebase/firestore.rules
.github/workflows/ci.yml
packages/core/
  package.json               "@spidrun/core", type: module, exports "./src/index.ts" and "./data/pi-100k.txt"
  tsconfig.json
  vitest.config.ts
  data/pi-100k.txt           100,000 digits, no "3.", no newline
  scripts/generate-pi.ts     writes data/pi-100k.txt after the two formulas agree
  src/index.ts               re-exports the public API
  src/pi/compute.ts          BigInt Machin and Störmer formulas + Chudnovsky (verification)
  src/pi/digits.ts           PiDigits accessor
  src/util/rng.ts            fnv1a + mulberry32
  src/util/day.ts            DayKey helpers
  src/run/types.ts           run config, state, actions, events, records
  src/run/engine.ts          createRun, step
  src/run/milestones.ts
  src/run/stats.ts           runStats, recordStats, compareSplits, updateBestSegments, toRunRecord
  src/sequence/session.ts    prompts + sequence reducer
  src/sequence/daily.ts      dailyChallengePrompts
  src/days/days.ts           doneThreshold, summarizeDay, computeStreak
  src/chunks/chunks.ts       ranges, groups, mastery, groupAttemptsFromRun, foldChunkProgress
  src/chunks/review.ts       errorWeights, pickReviewChunks
  src/chunks/goal.ts         goalProgress
  src/keypad/keypad.ts       grids, scramble, patternPath
  src/storage/codec.ts       encodeRun / decodeRun, monthKey
  test/*.test.ts             one test file per src module
firebase/firestore.rules
firebase/tests/rules.test.ts
firebase/vitest.config.ts
```

---

### Task 1: Workspace, CI and pi digits

**Files:**
- Create: the root `package.json`, `biome.json`, `CLAUDE.md`, `tsconfig.base.json` and `.github/workflows/ci.yml`
- Create: under `packages/core/`, the `package.json`, `tsconfig.json`, `vitest.config.ts`, `src/pi/compute.ts`, `src/pi/digits.ts`, `scripts/generate-pi.ts`, `data/pi-100k.txt` and `src/index.ts`
- Test: `packages/core/test/pi.test.ts`

**Interfaces:**
- Produces:
  - `computePiDigits(n: number, formula: 'machin' | 'stormer' | 'chudnovsky'): string`, which returns n digits after the decimal point.
  - `interface PiDigits { readonly length: number; at(pos: number): number; slice(from: number, to: number): string }`. Positions are 1-indexed and `to` is inclusive. Out of range throws `RangeError`.
  - `createPiDigits(text: string): PiDigits`

- [ ] **Step 1: Scaffold the workspace.**
  - **Root `package.json`:**
    - `"workspaces": ["packages/*"]`
    - Scripts:
      - `lint`: `biome check .`
      - `typecheck`: `tsc -p packages/core --noEmit`
      - `test`: `vitest run --dir packages/core`
      - `test:rules`: added in Task 10
      - `gen:pi`: `bun packages/core/scripts/generate-pi.ts`
    - devDeps: `typescript`, `vitest`, `@biomejs/biome`
  - **`tsconfig.base.json`:** `strict`, `noUncheckedIndexedAccess`, `target ES2022`, `module ESNext`, `moduleResolution Bundler`.
  - **`biome.json`:**
    - formatter: `indentStyle: "space"`, `indentWidth: 4`
    - javascript formatter: `quoteStyle: "double"`, `semicolons: "always"`
    - `assist.actions.source.organizeImports` with groups `[":PACKAGE:", ":NODE:"], ":BLANK_LINE:", [":PATH:", ":ALIAS:"]`, i.e. external first, then a blank line, then local
  - **`CLAUDE.md`:** project overview pointing to the spec and plans, the code-style rules from Global Constraints, and `bun run lint|typecheck|test|test:rules`.
  - Run `bun install` and check that `bun.lock` was created.

- [ ] **Step 2: Write the failing tests.**

```ts
// packages/core/test/pi.test.ts
const FIRST_50 = '14159265358979323846264338327950288419716939937510';
test('machin and stormer give the known first 50 digits', () => {
  expect(computePiDigits(50, 'machin')).toBe(FIRST_50);
  expect(computePiDigits(50, 'stormer')).toBe(FIRST_50);
});
test('formulas agree at 2000 digits', () => {
  expect(computePiDigits(2000, 'machin')).toBe(computePiDigits(2000, 'stormer'));
});
test('bundled data: 100k digits, known start, Feynman point at 762–767', () => {
  const pi = createPiDigits(readFileSync('data/pi-100k.txt', 'utf8'));
  expect(pi.length).toBe(100_000);
  expect(pi.slice(1, 50)).toBe(FIRST_50);
  expect(pi.slice(762, 767)).toBe('999999');
  expect(pi.at(1)).toBe(1);
  expect(pi.at(2)).toBe(4);
});
test('the whole bundled file matches an independent Chudnovsky computation', () => {
  const text = readFileSync('data/pi-100k.txt', 'utf8');
  expect(computePiDigits(100_000, 'chudnovsky')).toBe(text);
}, 120_000);
test('out of range throws', () => {
  const pi = createPiDigits('1415');
  expect(() => pi.at(0)).toThrow(RangeError);
  expect(() => pi.at(5)).toThrow(RangeError);
});
```

- [ ] **Step 3: Run `bun run test`.** Expect FAIL, because the modules aren't defined.

- [ ] **Step 4: Implement `computePiDigits`.**
  - Use the BigInt fixed point `10n ** BigInt(n + 10)`, with 10 guard digits.
  - `arctanInv(x)` is the series `Σ (-1)^k / ((2k+1)·x^(2k+1))`.
  - The formulas:
    - Machin: `16·atan(1/5) − 4·atan(1/239)`
    - Störmer: `44·atan(1/57) + 7·atan(1/239) − 12·atan(1/682) + 24·atan(1/12943)`
  - Chudnovsky: binary splitting over BigInt, plus an integer square root by Newton's method on `10005 · 10^(2·(n+10))`.
  - Take the string, drop the leading `3`, and return the first n digits.

- [ ] **Step 5: Implement `createPiDigits`** over the raw string. It should validate that the text is `/^\d+$/`.

- [ ] **Step 6: Write `scripts/generate-pi.ts`.**
  - Compute 100,000 digits with both formulas.
  - If they differ, exit 1. Otherwise, write `data/pi-100k.txt`.
  - Run `bun run gen:pi` and expect it to finish with the file written. It takes about a minute at most.

- [ ] **Step 7: Run `bun run test`.** Expect PASS.

- [ ] **Step 8: Write `ci.yml`.** It runs on push and pull_request:
  - `actions/checkout`
  - `oven-sh/setup-bun`
  - `bun install --frozen-lockfile`
  - `bun run lint`
  - `bun run typecheck`
  - `bun run test`

  The rules job is added in Task 10.

- [ ] **Step 9: Run `bun run lint && bun run typecheck`.** Expect a clean result.

- [ ] **Step 10: Commit** with the message `feat(core): workspace, CI, verified pi digits`.

---

### Task 2: Run engine, classic input with lives

**Files:**
- Create: `packages/core/src/run/types.ts`, `packages/core/src/run/engine.ts`, `packages/core/src/run/milestones.ts`
- Test: `packages/core/test/engine-classic.test.ts`

**Interfaces:**
- Consumes: `PiDigits`
- Produces:

```ts
type InputStyle = 'classic' | 'runway';
type RunMode = 'ranked' | 'sequence' | 'challenge' | 'practice' | 'learn' | 'review';
type MilestoneTier = 20 | 100 | 500 | 1000;
interface RunConfig {
  mode: RunMode; inputStyle: InputStyle;
  startDigit: number; endDigit: number | null;   // null = pi.length
  lives: number | null;                           // null = no lives (flag errors, allow backspace)
  lockoutMs: number;                              // 800 for classic with lives
  idleTimeoutMs: number | null;                   // ranked: 300_000; null = never
  maxDurationMs: number | null;                   // ranked: 21_600_000; null = never
  chunkTarget: number | null;
}
interface Entry { pos: number; digit: number; correct: boolean; t: number }
type RunAction =
  | { type: 'digit'; digit: number; t: number }
  | { type: 'backspace'; t: number }
  | { type: 'submit'; t: number }
  | { type: 'quit'; t: number }
  | { type: 'tick'; t: number };                  // the UI sends this about once a second; it only checks timeouts
type RunEvent =
  | { type: 'correct'; pos: number; t: number }
  | { type: 'wrong'; pos: number; typed: number; t: number }
  | { type: 'lifeLost'; livesLeft: number; t: number }
  | { type: 'milestone'; count: number; tier: MilestoneTier; t: number }
  | { type: 'split'; index: number; elapsedMs: number; t: number }
  | { type: 'ended'; reason: 'outOfLives' | 'reachedEnd' | 'quit' | 'idle' | 'timeLimit'; t: number };
interface RunState {
  config: RunConfig;
  cursor: number;              // next position to type
  entries: Entry[]; buffer: number[];
  livesLeft: number | null; lockedUntil: number;
  correctCount: number; wrongCount: number; mistakes: number[];
  lastMilestone: number; splits: number[];
  startedAt: number | null; lastInputAt: number | null; endedAt: number | null;
  events: RunEvent[];
}
createRun(config: RunConfig): RunState
step(pi: PiDigits, state: RunState, action: RunAction): RunState   // pure; returns a new object
milestoneTier(count: number): MilestoneTier | null
```

- [ ] **Step 1: Write the failing tests.** Pi starts `1 4 1 5 9 2 6 5 3 5`.

```ts
const ranked = (o: Partial<RunConfig> = {}): RunConfig => ({ mode: 'ranked', inputStyle: 'classic', startDigit: 1, endDigit: null, lives: 3, lockoutMs: 800, idleTimeoutMs: 300_000, maxDurationMs: 21_600_000, chunkTarget: null, ...o });
test('correct digits advance the cursor and set startedAt on the first digit', () => {
  let s = createRun(ranked());
  s = step(pi, s, { type: 'digit', digit: 1, t: 1000 });
  s = step(pi, s, { type: 'digit', digit: 4, t: 1200 });
  expect(s.cursor).toBe(3); expect(s.correctCount).toBe(2); expect(s.startedAt).toBe(1000);
});
test('a wrong digit costs a life, keeps the cursor, records the mistake and locks', () => {
  let s = step(pi, createRun(ranked()), { type: 'digit', digit: 7, t: 1000 });
  expect(s.livesLeft).toBe(2); expect(s.cursor).toBe(1); expect(s.mistakes).toEqual([1]);
  expect(s.lockedUntil).toBe(1800);
  expect(s.events.map(e => e.type)).toEqual(['wrong', 'lifeLost']);
});
test('taps during the lockout are ignored entirely', () => {
  let s = step(pi, createRun(ranked()), { type: 'digit', digit: 7, t: 1000 });
  const before = s;
  s = step(pi, s, { type: 'digit', digit: 7, t: 1500 });
  expect(s.livesLeft).toBe(2); expect(s.wrongCount).toBe(1); expect(s.events).toHaveLength(before.events.length);
  s = step(pi, s, { type: 'digit', digit: 1, t: 1800 });
  expect(s.cursor).toBe(2);
});
test('losing the third life ends the run', () => {
  let s = createRun(ranked({ lockoutMs: 0 }));
  for (const t of [1, 2, 3]) s = step(pi, s, { type: 'digit', digit: 0, t });
  expect(s.endedAt).toBe(3); expect(s.events.at(-1)).toMatchObject({ type: 'ended', reason: 'outOfLives' });
  expect(step(pi, s, { type: 'digit', digit: 1, t: 4 })).toBe(s);   // actions after the end are no-ops
});
test('backspace is a no-op with lives', () => { /* after 1 correct digit, backspace → cursor stays 2 */ });
test('typing digit endDigit ends with reachedEnd', () => {
  let s = createRun(ranked({ endDigit: 2 }));
  s = step(pi, s, { type: 'digit', digit: 1, t: 1 }); s = step(pi, s, { type: 'digit', digit: 4, t: 2 });
  expect(s.events.at(-1)).toMatchObject({ type: 'ended', reason: 'reachedEnd' });
});
test('quit ends the run', () => { /* reason 'quit', endedAt = t */ });
test('idle: a tick past the idle timeout ends the run at the last input time', () => {
  let s = step(pi, createRun(ranked()), { type: 'digit', digit: 1, t: 1000 });
  s = step(pi, s, { type: 'tick', t: 1000 + 299_999 }); expect(s.endedAt).toBeNull();
  s = step(pi, s, { type: 'tick', t: 1000 + 300_000 });
  expect(s.endedAt).toBe(1000); expect(s.events.at(-1)).toMatchObject({ type: 'ended', reason: 'idle' });
});
test('ticks before the first digit never end a run', () => { /* tick at t = 10_000_000 with startedAt null → unchanged */ });
test('timeLimit: a tick or digit at startedAt + maxDurationMs ends the run', () => {
  // maxDurationMs 10_000, idle off: digits every second; the tick at startedAt + 10_000 → reason 'timeLimit', endedAt = that t
});
test('a digit arriving after the idle deadline ends the run as idle and is not counted', () => {});
test('milestoneTier', () => {
  expect([19, 20, 40, 100, 500, 1000, 1500, 2000].map(milestoneTier)).toEqual([null, 20, 20, 100, 500, 1000, 500, 1000]);
});
test('milestone and split events fire at 20 and 100 correct digits from digit 1', () => {
  // feed pi.slice(1, 100) correctly at t = 1000 + i*100
  // expect milestone events with count 20, 40, 60, 80 (tier 20) and 100 (tier 100)
  // expect splits == [9900], i.e. the time from the first digit to digit 100
});
```

- [ ] **Step 2: Run `bun run test`.** Expect FAIL.

- [ ] **Step 3: Implement `milestoneTier`, `createRun` and `step` for classic input.** The rules:
  - A digit is ignored when `t < lockedUntil` or the run has ended.
  - The lockout only applies when `lives !== null`.
  - Every action first runs `checkTimeouts(state, t)`:
    - Idle is measured from `lastInputAt`.
    - The time limit is measured from `startedAt`.
    - Timeouts are checked before applying the action.
  - Any digit, backspace or submit updates `lastInputAt`.
  - Milestones fire only when `correctCount > lastMilestone`, which stops a re-fire after a practice backspace.
  - A split is pushed when a correct digit is committed at a `pos` that's a multiple of 100.
  - Leave runway input and no-lives input as `TODO(Task 3)` branches. A test in Task 3 covers them.

- [ ] **Step 4: Run `bun run test`.** Expect PASS.

- [ ] **Step 5: Commit** with the message `feat(core): run engine classic input with lives`.

---

### Task 3: Run engine, runway input and practice (no lives)

**Files:**
- Modify: `packages/core/src/run/engine.ts`
- Test: `packages/core/test/engine-runway-practice.test.ts`

**Interfaces:**
- Consumes and produces the same API as Task 2, with no new exports.

- [ ] **Step 1: Write the failing tests.**

```ts
test('runway: digits buffer until submit; backspace pops the buffer', () => {
  // ranked runway: digit 1, digit 4, digit 9, backspace → buffer [1,4]; cursor still 1
  // submit → cursor 3, correctCount 2, buffer []
});
test('runway with lives: correct prefix accepted, first error costs a life, rest discarded', () => {
  // buffer [1,4,7,5] → submit → cursor 3, livesLeft 2, mistakes [3], buffer [], no lockout (lockedUntil unchanged)
});
test('runway: submit with an empty buffer is a no-op', () => { /* the state object is identical (toBe) */ });
test('practice classic: wrong digits are committed and flagged, cursor advances', () => {
  // lives null: digits 1,7 → entries [{pos:1,correct:true},{pos:2,correct:false}], cursor 3, wrongCount 1, no lifeLost
});
test('practice classic: backspace removes the last entry and adjusts the counts', () => {
  // after 1,7 → backspace → cursor 2, entries length 1, wrongCount stays 1 (an attempt was made), mistakes stays [2]
});
test('practice: backspace at the start position is a no-op', () => { /* startDigit 50, nothing typed → toBe same state */ });
test('practice runway: submit commits all buffered digits flagged; backspace with empty buffer removes the last entry', () => {});
test('practice: startDigit 3201 begins at the cursor 3201', () => {});
```

- [ ] **Step 2: Run `bun run test`.** Expect FAIL.

- [ ] **Step 3: Implement the runway and no-lives branches in `step`.**
  - In practice, `wrongCount` and `mistakes` record attempts and are never decremented.
  - A backspace over a correct entry decrements `correctCount`.

- [ ] **Step 4: Run `bun run test`.** Expect PASS.

- [ ] **Step 5: Commit** with the message `feat(core): runway input and practice behaviour`.

---

### Task 4: Stats, splits comparison and run records

**Files:**
- Create: `packages/core/src/run/stats.ts`
- Test: `packages/core/test/stats.test.ts`

**Interfaces:**
- Consumes: `RunState`, `RunMode`, `InputStyle` (from Task 2)
- Produces:

```ts
interface RunStats { digits: number; durationMs: number; dps: number; accuracy: number }
runStats(s: RunState, now: number): RunStats        // duration = (endedAt ?? now) − startedAt; dps 0 if duration 0; accuracy 1 if no attempts
interface SplitRow { index: number; elapsedMs: number; segmentMs: number; deltaVsPbMs: number | null; gold: boolean }
compareSplits(current: number[], pb: number[] | null, bestSegments: number[]): SplitRow[]
updateBestSegments(best: number[], splits: number[]): number[]
interface RunRecord {
  mode: RunMode; inputStyle: InputStyle;
  startDigit: number; endPos: number;            // last committed position (startDigit − 1 if none)
  digits: number;                                // correctCount
  livesLeft: number | null; durationMs: number;
  splits: number[];                              // elapsed ms, rounded to 10 ms
  mistakes: number[];                            // positions of every wrong attempt, ascending order not required
  chunkTarget: number | null;
  threshold: number | null;                      // ranked only: the done threshold in force when played
  challengePassed: boolean | null;               // challenge only
  localDay: string; createdAt: number;
}
toRunRecord(s: RunState, meta: { localDay: string; threshold: number | null; challengePassed?: boolean | null }): RunRecord   // createdAt = startedAt
recordStats(r: RunRecord): { dps: number; accuracy: number }   // accuracy = digits / (digits + mistakes.length)
```

- [ ] **Step 1: Write the failing tests.**

```ts
test('runStats: dps and accuracy', () => { /* 10 correct, 2 wrong, startedAt 0, endedAt 5000 → dps 2, accuracy 10/12 */ });
test('runStats: no attempts yields dps 0 and accuracy 1', () => {});
test('compareSplits vs PB and gold segments', () => {
  const rows = compareSplits([60000, 125000], [62000, 120000], [61000, 60000]);
  expect(rows[0]).toMatchObject({ segmentMs: 60000, deltaVsPbMs: -2000, gold: true });
  expect(rows[1]).toMatchObject({ segmentMs: 65000, deltaVsPbMs: 5000, gold: false });
});
test('compareSplits with no PB: delta null, every segment gold when bestSegments is empty', () => {});
test('updateBestSegments keeps the per-index minimum and extends the array', () => {
  expect(updateBestSegments([61000], [60000, 125000])).toEqual([60000, 65000]);
});
test('toRunRecord copies the state; endPos = cursor − 1; createdAt = startedAt; splits rounded to 10 ms', () => {});
test('recordStats derives dps and accuracy from a record', () => {});
```

- [ ] **Step 2: Run `bun run test`.** Expect FAIL.
- [ ] **Step 3: Implement** in `stats.ts`.
- [ ] **Step 4: Run `bun run test`.** Expect PASS.
- [ ] **Step 5: Commit** with the message `feat(core): stats, splits and run records`.

---

### Task 5: Complete-the-sequence sessions and the daily challenge

**Files:**
- Create: `packages/core/src/util/rng.ts`, `packages/core/src/sequence/session.ts`, `packages/core/src/sequence/daily.ts`
- Test: `packages/core/test/sequence.test.ts`

**Interfaces:**
- Consumes: `PiDigits`, `InputStyle`, `RunRecord` (Task 4)
- Produces:

```ts
fnv1a(s: string): number
mulberry32(seed: number): () => number          // [0, 1)
interface Prompt { shownFrom: number; shownTo: number; answerFrom: number; answerTo: number }
makePrompts(range: { from: number; to: number }, shownLen: number, answerLen: number, count: number, rng: () => number): Prompt[]
interface SequenceConfig { prompts: Prompt[]; lives: number | null; inputStyle: InputStyle }
type SequenceAction = { type: 'digit'; digit: number; t: number } | { type: 'backspace'; t: number } | { type: 'submit'; t: number };
interface SequenceState {
  config: SequenceConfig; index: number; typed: number[]; buffer: number[];
  results: ('pass' | 'fail')[]; livesLeft: number | null;
  startedAt: number | null; endedAt: number | null; mistakes: number[];
}
createSequence(config: SequenceConfig): SequenceState
stepSequence(pi: PiDigits, s: SequenceState, a: SequenceAction): SequenceState
sequenceResult(s: SequenceState): { passed: number; total: number; passRate: number; challengePassed: boolean }   // challengePassed = passRate ≥ 0.8
dailyChallengePrompts(dayKey: string, uid: string, referenceBest: number): Prompt[]
sequenceToRunRecord(s: SequenceState, meta: { mode: 'sequence' | 'challenge'; localDay: string }): RunRecord
  // startDigit = first prompt's answerFrom; endPos = last prompt's answerTo; digits = correct answer digits;
  // challengePassed set for the challenge (null for sequence); threshold null
```

- [ ] **Step 1: Write the failing tests.**

```ts
test('makePrompts stays inside the range and is contiguous', () => {
  for (const p of makePrompts({ from: 1, to: 100 }, 10, 10, 50, mulberry32(1))) {
    expect(p.shownFrom).toBeGreaterThanOrEqual(1); expect(p.answerTo).toBeLessThanOrEqual(100);
    expect(p.answerFrom).toBe(p.shownTo + 1); expect(p.shownTo - p.shownFrom + 1).toBe(10); expect(p.answerTo - p.answerFrom + 1).toBe(10);
  }
});
test('classic: a wrong digit fails the prompt, costs a life when lives are set, and moves to the next prompt', () => {});
test('completing all answer digits correctly passes the prompt', () => {});
test('runway: submit checks the whole buffer; any wrong digit fails the prompt', () => {});
test('the run ends when all prompts are done or lives reach 0', () => {});
test('challenge: 16/20 passes, 15/20 fails', () => {
  // build a state with results = 16 × pass + 4 × fail → challengePassed true; 15/5 → false
});
test('sequenceToRunRecord sets challengePassed for the challenge and null for a plain sequence', () => {});
test('daily challenge is deterministic per day+uid and differs across days', () => {
  expect(dailyChallengePrompts('2026-12-11', 'u1', 3200)).toEqual(dailyChallengePrompts('2026-12-11', 'u1', 3200));
  expect(dailyChallengePrompts('2026-12-12', 'u1', 3200)).not.toEqual(dailyChallengePrompts('2026-12-11', 'u1', 3200));
});
test('daily challenge window: 1..floor(best/2), or 1..100 while best < 40; 20 prompts of 10/10', () => {
  const big = dailyChallengePrompts('2026-12-11', 'u1', 3200);
  expect(big).toHaveLength(20); expect(Math.max(...big.map(p => p.answerTo))).toBeLessThanOrEqual(1600);
  for (const best of [0, 39]) expect(Math.max(...dailyChallengePrompts('2026-12-11', 'u1', best).map(p => p.answerTo))).toBeLessThanOrEqual(100);
});
```

- [ ] **Step 2: Run `bun run test`.** Expect FAIL.
- [ ] **Step 3: Implement.**
  - The seed is `fnv1a(`${dayKey}:${uid}`)`.
  - The challenge config is `{ lives: null }`.
  - `shownFrom` is uniform in `[from, to − shownLen − answerLen + 1]`.
- [ ] **Step 4: Run `bun run test`.** Expect PASS.
- [ ] **Step 5: Commit** with the message `feat(core): sequence sessions and daily challenge`.

---

### Task 6: Days, "done" and streaks

**Files:**
- Create: `packages/core/src/util/day.ts`, `packages/core/src/days/days.ts`
- Test: `packages/core/test/days.test.ts`

**Interfaces:**
- Consumes: `RunRecord`
- Produces:

```ts
type DayKey = string;                                   // 'YYYY-MM-DD'
localDayKey(d: Date): DayKey                            // local calendar date
dayKeyFor(d: Date, rolloverHour: number): DayKey        // d.getHours() < rolloverHour → previous calendar day
addDays(key: DayKey, n: number): DayKey                 // UTC arithmetic on the parsed key
doneThreshold(referenceBest: number): number            // max(1, ceil(best * 0.5))
interface DaySummary {
  day: DayKey;
  bestRanked: { digits: number; livesLeft: number } | null;   // most digits, tie → more lives
  challengePassed: boolean; practiceDigits: number; done: boolean;
}
summarizeDay(day: DayKey, runs: RunRecord[]): DaySummary         // uses only runs with localDay === day
interface StreakInfo { current: number; longest: number; freezes: number; frozenDays: DayKey[] }
computeStreak(summaries: DaySummary[], today: DayKey): StreakInfo
```

- [ ] **Step 1: Write the failing tests.**

```ts
test('doneThreshold', () => { expect([0, 1, 3200, 3201].map(doneThreshold)).toEqual([1, 1, 1600, 1601]); });
test('summarizeDay: the ranked run meeting its own stored threshold marks the day done', () => {
  // ranked {digits: 1600, threshold: 1600} → done; {digits: 1599, threshold: 1600} → not done
});
test('summarizeDay: the stored threshold is used, not today’s best (past days never flip)', () => {
  // a run with threshold 100 and digits 120 stays done even if the current best is now 3000
});
test('summarizeDay: best ranked = most digits, tie broken by more lives left', () => {});
test('summarizeDay: a passed challenge alone marks the day done; practice digits are summed from practice/learn/review', () => {});
test('localDayKey uses the local date', () => { expect(localDayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05'); });
test('dayKeyFor with a rollover hour', () => {
  expect(dayKeyFor(new Date(2026, 0, 6, 1, 30), 2)).toBe('2026-01-05');
  expect(dayKeyFor(new Date(2026, 0, 6, 2, 0), 2)).toBe('2026-01-06');
  expect(dayKeyFor(new Date(2026, 0, 1, 0, 10), 1)).toBe('2025-12-31');
  expect(dayKeyFor(new Date(2026, 0, 6, 0, 10), 0)).toBe('2026-01-06');
});
test('addDays across month, year and DST edges', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2026-03-28', 2)).toBe('2026-03-30');   // EU DST start
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
});
test('streak: consecutive done days count; an unfinished today does not break it', () => {});
test('streak: 7 done days earn a freeze; a miss spends it and the streak continues', () => {
  // 7 done, 1 miss, 1 done (yesterday), today not done → current 8, freezes 0, frozenDays [miss]
});
test('streak: freezes cap at 2; two misses with one freeze breaks the streak', () => {});
test('streak: longest is kept after a break', () => {});
```

- [ ] **Step 2: Run `bun run test`.** Expect FAIL.
- [ ] **Step 3: Implement `computeStreak`.**
  - Walk from the earliest summary day to `today − 1`, keeping a `sinceEarn` counter.
  - A done day does `current++` and `sinceEarn++`. When `sinceEarn` reaches 7, add a freeze (capped at 2) and reset `sinceEarn`.
  - On a missed day:
    - If `current > 0` and you hold a freeze, spend it and record the day in `frozenDays`.
    - Otherwise, reset `current` and `sinceEarn` to 0.
  - Today counts toward `current` only if it's done.
- [ ] **Step 4: Run `bun run test`.** Expect PASS.
- [ ] **Step 5: Commit** with the message `feat(core): day summaries and streaks`.

---

### Task 7: Chunks, mastery, review selection and goal

**Files:**
- Create: `packages/core/src/chunks/chunks.ts`, `packages/core/src/chunks/review.ts`, `packages/core/src/chunks/goal.ts`
- Test: `packages/core/test/chunks.test.ts`

**Interfaces:**
- Consumes: `RunRecord`
- Produces:

```ts
CHUNK_SIZE = 100; DEFAULT_BREAKS = [10, 20, 30, 40, 50, 60, 70, 80, 90];
chunkIndexOf(pos: number): number                                   // ceil(pos/100)
chunkRange(n: number): { from: number; to: number }
validBreaks(breaks: number[]): boolean                              // strictly ascending, each in 1..99
groupsOf(n: number, breaks: number[]): { from: number; to: number }[]
interface GroupProgress { cleanStreak: number; mastered: boolean }
interface ChunkDoc { breaks: number[]; groups: GroupProgress[]; lastPracticedAt: number | null }
interface BreaksSetting { breaks: number[]; changedAt: number }   // stored in the profile settings, per chunk
newChunkDoc(breaks?: number[]): ChunkDoc
foldChunkProgress(runs: RunRecord[], settings: Map<number, BreaksSetting>): Map<number, ChunkDoc>
  // runs sorted by createdAt; for each chunk, only runs with createdAt ≥ changedAt count (a breaks change resets progress)
applyAttempt(p: GroupProgress, clean: boolean): GroupProgress       // clean → streak+1, mastered at 3; unclean → {0, false}
chunkPercent(doc: ChunkDoc): number                                 // floor(100 · mastered/groups)
groupAttemptsFromRun(run: RunRecord, breaksOf: (chunk: number) => number[]): { chunk: number; group: number; clean: boolean }[]
  // a learn run must carry chunkTarget too; a review run may span several chunks
type ReviewStrategy = 'stale' | 'errors' | 'mixed';
errorWeights(runs: RunRecord[], now: number, halfLifeDays?: number): Map<number, number>   // default 14
pickReviewChunks(o: { candidates: number[]; chunks: Map<number, ChunkDoc>; errors: Map<number, number>; strategy: ReviewStrategy; count: number }): number[]
goalProgress(best: number, goal: number, chunks: Map<number, ChunkDoc>): { bestPct: number; chunksPct: number; remaining: number }
```

- [ ] **Step 1: Write the failing tests.**

```ts
test('chunk math', () => { expect(chunkIndexOf(100)).toBe(1); expect(chunkIndexOf(101)).toBe(2); expect(chunkRange(33)).toEqual({ from: 3201, to: 3300 }); });
test('groupsOf with custom breaks', () => {
  expect(groupsOf(1, [10, 16])).toEqual([{ from: 1, to: 10 }, { from: 11, to: 16 }, { from: 17, to: 100 }]);
});
test('validBreaks rejects unsorted, duplicate and out-of-range values', () => {});
test('mastery: 3 clean in a row masters; unclean resets', () => {});
test('foldChunkProgress: runs before a breaks changedAt are ignored for that chunk; lastPracticedAt = latest counting run', () => {});
test('groupAttemptsFromRun: only learn/review, or practice with chunkTarget; ranked yields []', () => {});
test('groupAttemptsFromRun: only fully covered groups count; clean = no mistake in the group', () => {
  // practice chunkTarget 1, startDigit 1, endPos 15, mistakes [12], default breaks → [{group 0 clean}] (group 1 = 11..20 not fully covered)
});
test('errorWeights: ranked mistakes count too, decaying by half-life', () => {
  // a mistake at pos 150 now → chunk 2 weight 1; the same mistake 14 days ago → 0.5
});
test('pickReviewChunks stale: never-practiced first, then oldest lastPracticedAt', () => {});
test('pickReviewChunks errors: highest weight first', () => {});
test('pickReviewChunks mixed: alternates stale/errors, then fills with unmastered; no duplicates; length ≤ count', () => {});
test('goalProgress', () => {
  // best 3200, goal 3500 → bestPct 91 (floor), remaining 300; chunksPct = mastered (100%) chunks among 1..35, ÷ 35
});
```

- [ ] **Step 2: Run `bun run test`.** Expect FAIL.
- [ ] **Step 3: Implement.** The error weight of a mistake is `0.5 ** (ageDays / halfLifeDays)`.
- [ ] **Step 4: Run `bun run test`.** Expect PASS.
- [ ] **Step 5: Commit** with the message `feat(core): chunks, mastery, review and goal`.

---

### Task 8: Keypad layouts and pattern paths

**Files:**
- Create: `packages/core/src/keypad/keypad.ts`
- Modify: `packages/core/src/index.ts` so it exports the public API from all modules
- Test: `packages/core/test/keypad.test.ts`

**Interfaces:**
- Produces:

```ts
type KeypadKind = 'phone' | 'calculator';
type Grid = (number | null)[][];               // 4 rows × 3 cols; 0 in the bottom middle
keypadGrid(kind: KeypadKind): Grid             // phone [[1,2,3],[4,5,6],[7,8,9],[null,0,null]]; calculator rows 7-8-9 / 4-5-6 / 1-2-3
scrambledGrid(rng: () => number): Grid         // the same 10 slots, digits shuffled (Fisher–Yates)
patternPath(digits: string, grid: Grid): { row: number; col: number }[]
```

- [ ] **Step 1: Write the failing tests.**

```ts
test('phone vs calculator place 1 differently', () => {
  expect(patternPath('1', keypadGrid('phone'))).toEqual([{ row: 0, col: 0 }]);
  expect(patternPath('1', keypadGrid('calculator'))).toEqual([{ row: 2, col: 0 }]);
});
test('patternPath maps each digit; 0 is at row 3 col 1', () => {});
test('scrambledGrid holds each digit 0–9 once, in the same slots, and is deterministic for a seed', () => {});
test('index exports the public API', () => { /* import * as core from '../src/index'; expect(typeof core.step).toBe('function') … */ });
```

- [ ] **Step 2: Run `bun run test`.** Expect FAIL.
- [ ] **Step 3: Implement** `keypad.ts` and `index.ts`.
- [ ] **Step 4: Run `bun run test && bun run typecheck && bun run lint`.** Expect PASS.
- [ ] **Step 5: Commit** with the message `feat(core): keypad layouts and pattern paths`.

---

### Task 9: Run record codec

**Files:**
- Create: `packages/core/src/storage/codec.ts`
- Modify: `packages/core/src/index.ts` (exports)
- Test: `packages/core/test/codec.test.ts`

**Interfaces:**
- Consumes: `RunRecord` (Task 4)
- Produces:

```ts
CODEC_VERSION = 1;
encodeRun(r: RunRecord): string             // base64url, no padding
decodeRun(s: string): RunRecord             // throws on an unknown version or truncated input
monthKey(localDay: string): string          // '2026-12-11' → '2026-12'
```

**Layout of version 1.** Every integer is an unsigned LEB128 varint, and nullable fields are stored as value + 1, with 0 meaning null.
- The version byte
- `mode` index, `inputStyle` index
- `livesLeft+1`, `startDigit`, `endPos − startDigit + 1`, `digits`
- `durationMs / 10` (rounded), and `createdAt` in seconds plus a separate `createdAt % 1000` (so the full milliseconds survive)
- `localDay` as days since 2020-01-01
- `threshold+1`, `chunkTarget+1`, and `challengePassed` as 0 = null, 1 = false, 2 = true
- `splits.length` followed by split deltas in centiseconds
- `mistakes.length` followed by the mistakes sorted ascending, delta-encoded

  Decoding returns the mistakes sorted. Order isn't meaningful.

- [ ] **Step 1: Write the failing tests.**

```ts
test('round-trip of a full ranked record', () => { expect(decodeRun(encodeRun(rec))).toEqual(rec); });
test('round-trip at the edges: no splits, no mistakes, nulls, positions near 100000', () => {});
test('a 3200-digit ranked run with 32 splits and 2 mistakes encodes to ≤ 200 characters', () => {});
test('unknown version and truncated input throw', () => {});
test('monthKey', () => { expect(monthKey('2026-12-11')).toBe('2026-12'); });
```

- [ ] **Step 2: Run `bun run test`.** Expect FAIL.
- [ ] **Step 3: Implement `codec.ts`.** Use a `Uint8Array` writer and reader, and `btoa`/`atob` with the url-safe alphabet. Both are available in Bun and browsers.
- [ ] **Step 4: Run `bun run test`.** Expect PASS.
- [ ] **Step 5: Commit** with the message `feat(core): compact run record codec`.

---

### Task 10: Firestore security rules and CI rules job

**Files:**
- Create: `firebase.json`, `firebase/firestore.rules`, `firebase/vitest.config.ts`, `firebase/tests/rules.test.ts`
- Modify: the root `package.json` (`test:rules` script; devDeps `firebase-tools`, `@firebase/rules-unit-testing`, `firebase`), and `.github/workflows/ci.yml` (add a rules job)

**Interfaces:**
- Produces: the rules contract that Plan 2's sync layer relies on.
  - The owner can read and write `users/{uid}`, the profile doc.
  - `users/{uid}/log/{month}`:
    - The owner can read and create it. No delete (amended in the final review: delete-and-recreate would get around append-only).
    - An **update** is allowed only if `request.resource.data.runs` still contains every existing entry (`hasAll`) and `runs` is the only field. In other words, append only.
  - Everything else is denied.

- [ ] **Step 1: Write the failing tests.** They use `initializeTestEnvironment({ projectId: 'demo-spidrun', firestore: { rules } })`.

```ts
test('owner can write and read their profile and log', async () => { /* assertSucceeds for alice on users/alice and users/alice/log/2026-12 */ });
test('another user cannot read or write alice’s data', async () => { /* assertFails for bob on each path */ });
test('unauthenticated access is denied', async () => {});
test('log: arrayUnion append succeeds; an update removing an entry fails; adding another field fails', async () => {});
test('top-level paths outside users/ are denied', async () => { /* e.g. /leaderboard/x */ });
```

- [ ] **Step 2: Add `test:rules`:** `firebase emulators:exec --only firestore --project demo-spidrun "bunx vitest run --dir firebase"`. Then run `bun run test:rules`. Expect FAIL, because the rules file is missing or empty.

- [ ] **Step 3: Write `firestore.rules`.**

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function isOwner(uid) { return request.auth != null && request.auth.uid == uid; }
    match /users/{uid} {
      allow read, write: if isOwner(uid);
      match /log/{month} {
        allow read, create, delete: if isOwner(uid);
        allow update: if isOwner(uid)
          && request.resource.data.keys().hasOnly(['runs'])
          && request.resource.data.runs.hasAll(resource.data.runs);
      }
    }
  }
}
```

- [ ] **Step 4: Run `bun run test:rules`.** Expect PASS.

- [ ] **Step 5: Add a `rules` job to `ci.yml`:**
  - `actions/setup-java` with temurin 21
  - `actions/setup-node` with Node 22
  - `oven-sh/setup-bun`
  - `bun install --frozen-lockfile`
  - `bun run test:rules`

- [ ] **Step 6: Run `bun run lint && bun run typecheck && bun run test`.** Expect everything to pass.

- [ ] **Step 7: Commit** with the message `feat: firestore security rules with emulator tests and CI job`.
