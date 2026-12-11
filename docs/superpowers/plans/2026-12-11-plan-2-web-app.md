# Plan 2: Web app

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The spidrun website, with these parts:
- sign-in (Google, GitHub, guest)
- syncing runs and settings through Firestore
- every game mode (ranked, complete-the-sequence, daily challenge, practice, learn, review)
- the chunk map and the chunk editor
- pi reference
- settings
- the home screen with streak and today's status
- a GitHub Actions deploy to Cloudflare

**Architecture:**
- `apps/web` is a SolidJS SPA that calls `@spidrun/core` for every rule.
- A thin data layer writes packed runs to `users/{uid}/log/{YYYY-MM}` and the profile to `users/{uid}`.
- Everything shown (streak, bests, chunk progress, calendar status) is derived in memos from the decoded runs and the sanitized profile.
- In development and tests, the app talks to the local Firebase emulators. Production config comes from build-time env vars.

**Tech Stack:**
- SolidJS 1.9, `@solidjs/router` 0.16, `solid-motionone`
- Vite 8, `vite-plugin-solid`, SCSS modules (`sass-embedded`)
- Firebase JS SDK (Auth, Firestore)
- Vitest with jsdom and `@solidjs/testing-library`
- Wrangler (Workers static assets) and GitHub Actions

**Spec:** `docs/superpowers/specs/2026-12-11-spidrun-design.md`

**Not in this plan:**
- Plan 3: Android (Capacitor, widgets, notifications, APK release, `version.json`)
- Plan 4: progression tab, profile page, goal display, month/year recap, share images

## Global Constraints

- **Code style:** follow `CLAUDE.md`. That means double quotes, semicolons, 4-space indent, grouped imports, blank-line grouping, comments only where needed, and strict typing with no `any`.
- **Rules live in core.** The web app never re-implements a rule. Ranked, sequence and challenge configs are built only through `rankedRunConfig`, `sequenceConfig` and `challengeConfig`. Practice, learn and review use `practiceRunConfig`. Day keys come from `dayKeyAt`, thresholds from `doneThreshold(referenceBest(...))`, and the challenge from `dailyChallengePrompts`.
- **Solid version:** 1.9.x. Solid 2.0's plugin ecosystem doesn't support it yet.
- **Keypad input:** fires on `pointerdown`, with `touch-action: manipulation` and no click handlers. Physical keyboard: `0`–`9` type a digit, `Backspace` deletes, `Enter` submits (runway), `Escape` quits.
- **Never block input during a run.** Milestone effects animate only `transform`/`opacity`, never cover the keypad, and the markers stay in the digit list.
- **Digit list:** a small gap every `digitGroup` digits (10 or 20, a setting) and a line break every 100.
- **Milestone tiers and colors:** 20 is soft, 100 amber, 500 violet, 1000 white-gold. 500 and 1000 add a one-time pulse, a light sweep back along the list, a tier-colored count, a distinct haptic pattern and a sound. No confetti and no mascot.
- **Saving runs:**
  - A run is saved only if it started (`startedAt !== null`).
  - `localDay = dayKeyAt(new Date(record.createdAt), profile.rollover)`.
  - Ranked runs store `threshold = doneThreshold(referenceBest(runs, profile.referenceBest))`, computed when the run starts.
- **Firestore paths:**
  - Profile: `users/{uid}`.
  - Runs log: `users/{uid}/log/{YYYY-MM}` as `{ runs: string[] }`. Writes are `setDoc(..., { runs: arrayUnion(encoded) }, { merge: true })`.
  - Never delete. The rules forbid it.
- **Untrusted data:** profile data read from Firestore always goes through `sanitizeProfile`. A run entry that fails `decodeRun` is skipped with `console.warn` and never breaks the month.
- **Emulators:** projectId `demo-spidrun`, Auth on 9099 and Firestore on 8080. When `import.meta.env.VITE_USE_EMULATORS === "true"`, the app connects to the emulators.
- **Production Firebase config:** `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`. These are public values, stored as GitHub Actions *variables*.

## Review Focus

1. **Linking a guest to an account that already has data.**
   - The guest's runs must be read *before* switching accounts, then appended to the existing account. No run may be lost and none duplicated: `arrayUnion` dedupes identical strings.
   - Test in Task 3.
2. **The tab is hidden or the app is backgrounded mid-ranked run.**
   - The clock keeps running, and the next tick after returning ends the run as `idle` with `endedAt = lastInputAt`.
   - The run is still saved.
   - Test in Task 5.
3. **A malformed profile doc or log entry,** from an old client or a manual edit, must not crash the app. Defaults are used and bad entries skipped. Tests in Tasks 1 and 3.
4. **Typing faster than rendering.** Rapid `pointerdown`s (10 within 100 ms) must each reach the engine in order. No input may be dropped or reordered by async state. Test in Task 5.
5. **Saving at the day boundary.** A run started at 23:58 and ended at 00:03 is saved under the start day. With rollover hour 2, a run started at 01:30 is saved under the previous day. Test in Task 5.

---

## File structure

```
packages/core/src/run/personalBest.ts      personalBest, bestSegments
packages/core/src/settings/profile.ts      Profile, defaultProfile, sanitizeProfile
apps/web/
  package.json  index.html  vite.config.ts  tsconfig.json  vitest.config.ts  wrangler.jsonc  .env.example
  src/main.tsx                             mounts <App/>
  src/App.tsx                              router + providers
  src/styles/{tokens,mixins,global}.scss
  src/lib/firebase.ts                      initFirebase (emulator switch)
  src/lib/auth.ts                          sign-in, guest, link-with-merge
  src/lib/runsLog.ts                       appendRun, subscribeRuns, readAllRuns
  src/lib/profileDoc.ts                    subscribeProfile, saveProfile
  src/lib/pi.ts                            loadPi
  src/lib/feedback.ts                      haptics + sounds interface (web impl)
  src/state/AppState.tsx                   context: user, profile, runs, derived memos
  src/state/runController.ts               engine wrapper: clock, ticks, input queue, save on end
  src/state/sequenceController.ts          same for sequence/challenge
  src/components/Keypad/                   Keypad.tsx + .module.scss
  src/components/DigitList/                DigitList.tsx + .module.scss
  src/components/RunHud/                   RunHud.tsx (timer, dps, accuracy, lives, PB delta, goal, combo heat)
  src/components/SplitsTable/              SplitsTable.tsx
  src/components/PatternView/              PatternView.tsx (SVG)
  src/screens/{Home,SignIn,Ranked,Sequence,Challenge,Practice,ChunkMap,ChunkDetail,Review,Reference,Settings,Results}.tsx (+ .module.scss)
  test/…                                   one test file per lib/state/component unit
firebase/vitest.web.config.ts              runs apps/web/test/emulator/** under the emulators
.github/workflows/ci.yml                   + web build/test; emulator job also runs web emulator tests
.github/workflows/deploy-web.yml           build + wrangler deploy + firestore rules deploy
```

---

### Task 1: Core additions: personal best and profile

**Files:**
- Create: `packages/core/src/run/personalBest.ts`, `packages/core/src/settings/profile.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/test/personalBest.test.ts`, `packages/core/test/profile.test.ts`

**Interfaces:**
- Consumes:
  - `RunRecord`, `updateBestSegments` (core run)
  - `KeypadKind` (keypad)
  - `RolloverChange`, `ReferenceBestSetting`, `IDLE_TIMEOUT_DEFAULT_MS`, `normalizeIdleTimeoutMs`, `ROLLOVER_MAX_HOUR` (settings)
  - `BreaksSetting`, `validBreaks` (chunks)
- Produces:

```ts
personalBest(runs: RunRecord[]): RunRecord | null            // ranked: most digits, tie → more lives, tie → earlier createdAt
bestSegments(runs: RunRecord[]): number[]                     // fold updateBestSegments over ranked runs in createdAt order
type TimerMode = "live" | "end";
type ScrambleMode = "off" | "perRun" | "perDigit";
interface Profile {
    keypad: KeypadKind; keypadSize: "s" | "m" | "l"; keypadHand: "left" | "right" | "center";
    inputStyle: InputStyle; timer: TimerMode; digitGroup: 10 | 20;
    sound: boolean; haptics: boolean; idleTimeoutMs: number; hintDelaySec: number | null; scramble: ScrambleMode;
    goal: number | null; frontier: number;                    // frontier = chunk number ≥ 1
    rollover: RolloverChange[]; referenceBest: ReferenceBestSetting | null;
    layouts: Record<string, BreaksSetting>;                   // key = chunk number as string
}
defaultProfile(): Profile        // phone, "m", "center", classic, live, 10, sound on, haptics on, 300_000, null, "off", null, 1, [], null, {}
sanitizeProfile(raw: unknown): Profile
```

- [ ] **Step 1: Write the failing tests.**
  - `personalBest`:
    - It picks the most digits, then the most lives, then the earliest run.
    - It ignores non-ranked runs.
    - It returns `null` when there are no ranked runs.
  - `bestSegments`:
    - Two ranked runs with splits `[60000, 125000]` and `[61000, 119000]` give `[60000, 58000]`.
  - `sanitizeProfile`:
    - Garbage (`null`, `42`, `{ keypad: "x" }`) gives `defaultProfile()`, field by field.
    - A valid full profile round-trips unchanged.
    - `idleTimeoutMs` is passed through `normalizeIdleTimeoutMs`.
    - A rollover list is dropped entirely if it's unsorted or has an hour outside 0..4.
    - A `layouts` entry is dropped if its breaks are invalid, if its sections aren't a subset of its breaks, or if its key isn't a positive integer.
    - `frontier < 1` becomes 1.
    - `goal ≤ 0` becomes `null`.
    - `digitGroup` must be 10 or 20.
    - `hintDelaySec` must be null or an integer from 1 to 30.
- [ ] **Step 2:** Run `bun run test`. Expect FAIL, because the modules aren't defined.
- [ ] **Step 3:** Implement both modules. `sanitizeProfile` checks each field with a type guard and falls back to the default for that field.
- [ ] **Step 4:** Run `bun run test && bun run typecheck && bun run lint`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(core): personal best and profile sanitizing`.

---

### Task 2: Web scaffold, styles foundation and CI

**Files:**
- Create: everything under `apps/web/` listed above except `src/lib/*`, `src/state/*`, `src/components/*` and the screens (those come later). Also `src/styles/*`, `src/App.tsx` (routes rendering placeholder screens), `src/main.tsx`, `.env.example` and `apps/web/test/app.test.tsx`.
- Modify:
  - root `package.json`:
    - workspaces `["packages/*", "apps/*"]`
    - scripts:
      - `dev`: `bun --cwd apps/web run dev`
      - `build`: `bun --cwd apps/web run build`
      - `test:web`: `vitest run --config apps/web/vitest.config.ts`
      - `typecheck` gains `&& tsc -p apps/web --noEmit`
  - `.github/workflows/ci.yml`: the check job also runs `bun run test:web` and `bun run build`
  - `biome.json` if JSX needs settings

**Interfaces:**
- Produces:
  - Routes: `/`, `/signin`, `/ranked`, `/sequence`, `/challenge`, `/practice`, `/chunks`, `/chunks/:n`, `/review`, `/reference`, `/settings`.
  - Every screen file exports a default component.
  - `tokens.scss` defines CSS custom properties:
    - colors: `--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--good`, `--bad`, `--gold`
    - tier colors: `--tier-20`, `--tier-100`, `--tier-500`, `--tier-1000`
    - `--radius`, plus a spacing scale `--s1`…`--s6`
  - `mixins.scss` provides `@mixin pressable` (the 3D bottom edge with a squish on `:active` and `[data-pressed]`).

- [ ] **Step 1:** Write `apps/web/test/app.test.tsx`. It renders `<App/>` inside a memory router at `/reference` and asserts that the Reference placeholder heading is in the document. It also asserts that an unknown route renders the Home screen.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL, because there's no app yet.
- [ ] **Step 3:** Scaffold.
  - Vite config: `vite-plugin-solid`, plus `resolve.conditions` for Solid in Vitest (`environment: "jsdom"`).
  - `index.html` with a viewport meta tag that allows no zoom on double-tap.
  - Placeholder screens.
  - `.env.example` lists the four `VITE_FIREBASE_*` variables and `VITE_USE_EMULATORS=true`.
- [ ] **Step 4:** Run `bun run test:web && bun run build && bun run typecheck && bun run lint`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): scaffold SolidJS app, styles foundation, CI build`.

---

### Task 3: Firebase, auth and the runs log (emulator-tested)

**Files:**
- Create: `apps/web/src/lib/firebase.ts`, `auth.ts`, `runsLog.ts`, `profileDoc.ts`; `apps/web/test/emulator/sync.test.ts`; `firebase/vitest.web.config.ts`
- Modify:
  - `firebase.json`: add the auth emulator on port 9099
  - root `package.json`: `test:rules` becomes `firebase emulators:exec --only firestore,auth --project demo-spidrun "bunx vitest run --config firebase/vitest.config.ts && bunx vitest run --config firebase/vitest.web.config.ts"`

**Interfaces:**
- Consumes: `encodeRun`, `decodeRun`, `monthKey`, `RunRecord`, `Profile`, `sanitizeProfile`, `defaultProfile`
- Produces:

```ts
interface FirebaseHandles { app: FirebaseApp; auth: Auth; db: Firestore }
initFirebase(env?: ImportMetaEnv): FirebaseHandles             // emulators when VITE_USE_EMULATORS === "true"; persistentLocalCache in the browser
type Provider = "google" | "github";
signInWithProvider(h: FirebaseHandles, provider: Provider): Promise<User>   // guest → link; on credential-already-in-use → mergeGuestInto
signInAsGuest(h: FirebaseHandles): Promise<User>
signOutUser(h: FirebaseHandles): Promise<void>
mergeGuestInto(h: FirebaseHandles, guestRuns: string[], credential: AuthCredential): Promise<User>
appendRun(db: Firestore, uid: string, record: RunRecord): Promise<void>
appendEncoded(db: Firestore, uid: string, encoded: string[]): Promise<void>   // groups by month (decodes for localDay)
subscribeRuns(db: Firestore, uid: string, onRuns: (runs: RunRecord[]) => void): Unsubscribe
readAllEncoded(db: Firestore, uid: string): Promise<string[]>
subscribeProfile(db: Firestore, uid: string, onProfile: (p: Profile) => void): Unsubscribe   // missing doc → defaultProfile()
saveProfile(db: Firestore, uid: string, patch: Partial<Profile>): Promise<void>                // setDoc merge
```

- [ ] **Step 1: Write the failing emulator tests.** They use `signInWithCredential(auth, GoogleAuthProvider.credential('{"sub":"…","email":"…"}'))`, which the emulator accepts.
  - `appendRun` then `subscribeRuns` delivers the decoded record.
  - Two runs in different months land in two log docs.
  - Appending the same record twice stores it once.
  - A log doc containing `"garbage"` still delivers the valid runs.
  - `subscribeProfile` gives defaults for a missing doc, and `sanitizeProfile` output for a doc with `{ keypad: 7 }`.
  - **Guest link to a fresh account:**
    - Setup: a guest appends a run, then links to a new Google credential.
    - Expected: the uid is unchanged and the run is still there.
  - **Guest link to an existing account** (Review Focus 1):
    - Setup: an account with 1 run exists. A guest has 2 runs, one of them byte-identical to the account's run.
    - Action: `signInWithProvider` with that account's credential.
    - Expected: the current user is the account, and it now has exactly 2 distinct runs.
- [ ] **Step 2:** Run `bun run test:rules`. Expect FAIL, because the modules aren't defined.
- [ ] **Step 3: Implement.**
  - `signInWithProvider`:
    - Uses `signInWithPopup` (or `linkWithPopup` when the current user is anonymous) on the web.
    - The credential path, for tests and for the Capacitor plugin in Plan 3, goes through an internal `signInOrLink(h, credential)` that both share.
    - On `auth/credential-already-in-use`:
      - read the guest runs with `readAllEncoded` first
      - get the credential with `OAuthProvider.credentialFromError`
      - call `mergeGuestInto`, which signs in with the credential and then calls `appendEncoded`
- [ ] **Step 4:** Run `bun run test:rules`. Expect PASS: both the rules tests and the web emulator tests.
- [ ] **Step 5:** Commit: `feat(web): firebase auth with guest merge, runs log and profile sync`.

---

### Task 4: App state, pi loading and feedback

**Files:**
- Create: `apps/web/src/state/AppState.tsx`, `apps/web/src/lib/pi.ts`, `apps/web/src/lib/feedback.ts`
- Test: `apps/web/test/appState.test.tsx`

**Interfaces:**
- Consumes: Task 1 and Task 3 functions, plus the core `summarizeDay`, `computeStreak`, `referenceBest`, `allTimeBest`, `foldChunkProgress`, `dayKeyAt`, `doneThreshold`
- Produces:

```ts
loadPi(): Promise<PiDigits>                          // fetches the core data file via Vite ?url import, cached in memory
interface Feedback { key(correct: boolean): void; lifeLost(): void; milestone(tier: MilestoneTier): void }
createWebFeedback(o: { sound: () => boolean; haptics: () => boolean }): Feedback   // navigator.vibrate + Web Audio
interface DerivedState {
    runs: Accessor<RunRecord[]>; profile: Accessor<Profile>;
    today: Accessor<DayKey>;                                         // dayKeyAt(now, rollover), refreshed every minute
    summaries: Accessor<Map<DayKey, DaySummary>>; todaySummary: Accessor<DaySummary>;
    streak: Accessor<StreakInfo>; allTimeBest: Accessor<number>; referenceBest: Accessor<number>;
    threshold: Accessor<number>; pb: Accessor<RunRecord | null>; bestSegments: Accessor<number[]>;
    chunks: Accessor<Map<number, ChunkDoc>>;
}
createDerivedState(runs: Accessor<RunRecord[]>, profile: Accessor<Profile>, now: Accessor<Date>): DerivedState
<AppStateProvider> / useAppState(): DerivedState & { user, handles, saveRun(record), updateProfile(patch) }
```

- [ ] **Step 1: Write the failing tests** for `createDerivedState`, using fixed signals.
  - Three ranked runs on consecutive days, each over its threshold, give `streak().current === 3`.
  - `threshold()` equals `doneThreshold(referenceBest(...))` and updates when a new PB run is added.
  - `todaySummary()` uses `profile.rollover`: with hour 2 and `now` = 01:30, today is the previous calendar day.
  - `chunks()` reflects `profile.layouts` breaks.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - The provider wires up Firebase from Task 3. It signs in as a guest automatically when there's no user, so the app is playable immediately.
  - `saveRun` appends with `appendRun`. Firestore's offline cache covers being offline.
- [ ] **Step 4:** Run `bun run test:web`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): derived app state, pi loading, feedback`.

---

### Task 5: Run controller

**Files:**
- Create: `apps/web/src/state/runController.ts`, `apps/web/src/state/sequenceController.ts`
- Test: `apps/web/test/runController.test.ts`, `apps/web/test/sequenceController.test.ts`

**Interfaces:**
- Consumes: core `createRun`, `step`, `RunConfig`, `RunEvent`, `toRunRecord`, `createSequence`, `stepSequence`, `sequenceToRunRecord`, `dayKeyAt`
- Produces:

```ts
interface Clock { now(): number; setInterval(fn: () => void, ms: number): () => void }
interface RunController {
    state: Accessor<RunState>;
    onEvents(fn: (events: RunEvent[]) => void): void;     // new events after each action, in order
    digit(d: number): void; backspace(): void; submit(): void; quit(): void;
    dispose(): void;
}
createRunController(o: {
    pi: PiDigits; config: RunConfig; clock: Clock; rollover: RolloverChange[];
    threshold: number | null;                              // ranked only
    onFinished: (record: RunRecord) => void;               // called once, only if the run started
}): RunController                                          // ticks every 1000 ms while running
createSequenceController(o: { pi; config: SequenceConfig; mode: "sequence" | "challenge"; clock; rollover; onFinished }): SequenceController
                                                           // same shape; quit() ends and saves when started
```

- [ ] **Step 1: Write the failing tests,** using a fake `Clock`.
  - Ten `digit()` calls within 100 ms all apply, in order (Review Focus 4).
  - A tick past the idle timeout ends the run, then `onFinished` is called once, with `durationMs = lastInputAt − startedAt` (Review Focus 2).
  - A run never started calls `onFinished` zero times on `quit()`.
  - The day boundary (Review Focus 5):
    - Started at 23:58 and ended at 00:03: `localDay` is the start day.
    - Rollover hour 2 and started at 01:30: `localDay` is the previous day.
  - `onEvents` receives `milestone` events in order.
  - `dispose()` stops ticks.
  - For the sequence controller: a quit mid-challenge saves a record with `challengePassed: false`.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement** with a Solid signal holding the state.
  - Every input is applied synchronously through `step`, so there's no async gap to drop or reorder inputs.
  - Events are diffed by length.
- [ ] **Step 4:** Run `bun run test:web`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): run and sequence controllers`.

---

### Task 6: Keypad

**Files:**
- Create: `apps/web/src/components/Keypad/Keypad.tsx`, `Keypad.module.scss`
- Test: `apps/web/test/keypad.test.tsx`

**Interfaces:**
- Consumes: `keypadGrid`, `scrambledGrid`, `Grid`, `mulberry32`
- Produces:

```ts
interface KeypadProps {
    grid: Grid; onDigit(d: number): void;
    onBackspace?(): void; onSubmit?(): void;              // keys shown only when given
    disabled?: boolean; size?: "s" | "m" | "l"; hand?: "left" | "right" | "center";
}
default function Keypad(p: KeypadProps): JSX.Element
useKeyboardInput(handlers: { digit; backspace?; submit?; quit? }, enabled: Accessor<boolean>): void   // window keydown
```

- [ ] **Step 1: Write the failing tests.**
  - `pointerdown` on the "5" key calls `onDigit(5)`.
  - A `click` alone calls nothing.
  - A calculator grid renders 7 first.
  - A scrambled grid renders its digits in the grid's order.
  - `disabled` ignores input.
  - Keyboard `7`, `Backspace`, `Enter` and `Escape` reach their handlers. Keys pressed with Ctrl or Meta are ignored.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - Buttons use `@include pressable`.
  - Each key sets `data-pressed` from `pointerdown` until `pointerup`/`pointercancel`.
  - Set `touch-action: manipulation` and `user-select: none`.
- [ ] **Step 4:** Run `bun run test:web`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): keypad with pointerdown and keyboard input`.

---

### Task 7: Digit list and run HUD

**Files:**
- Create: `apps/web/src/components/DigitList/*`, `apps/web/src/components/RunHud/*`, `apps/web/src/components/SplitsTable/*`
- Test: `apps/web/test/digitList.test.tsx`, `apps/web/test/runHud.test.tsx`

**Interfaces:**
- Consumes: `Entry`, `milestoneTier`, `runStats`, `compareSplits`, `SplitRow`
- Produces:

```ts
interface DigitListProps {
    entries: Entry[]; buffer?: number[];                    // runway buffer shown after the entries
    group: 10 | 20; hint?: number | null;                   // faded next digit (practice hint)
    showLeadingThree?: boolean;                             // "3." prefix when the list starts at digit 1
}
default function DigitList(p: DigitListProps): JSX.Element  // auto-scrolls to the end; markers by milestoneTier(count of correct up to entry)
interface RunHudProps {
    state: RunState; now: Accessor<number>; timer: TimerMode;
    pbSplits: number[] | null; goal: number | null;
}
default function RunHud(p: RunHudProps): JSX.Element
heatLevel(dps: number): 0 | 1 | 2 | 3                        // <1, <2, <3, ≥3 digits per second
default function SplitsTable(p: { rows: SplitRow[] }): JSX.Element
```

- [ ] **Step 1: Write the failing tests.**
  - **Gaps and line breaks:**
    - 25 entries with group 10 render 3 groups.
    - 130 entries start a second line at position 101.
  - **Markers and flags:**
    - The entry that brings the correct count to 20 has `data-tier="20"`.
    - The entry for correct count 100 has `data-tier="100"`.
    - Wrong entries have `data-wrong`.
    - A runway buffer renders as `data-pending`.
  - **HUD:**
    - `timer: "end"` hides the time until `endedAt` is set.
    - Lives render as 3 pips.
    - The goal shows a marker once reached.
  - **Splits and heat:**
    - `SplitsTable` marks rows `data-delta="ahead" | "behind"` and `data-gold`.
    - `heatLevel` boundaries: `[0.5, 1, 2.9, 3] → [0, 1, 2, 3]`.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - Use `<For>` with keyed entries, so appending a digit adds one node.
  - The 500/1000 sweep is a CSS animation on a pseudo-element, triggered by `data-tier`.
- [ ] **Step 4:** Run `bun run test:web`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): digit list with milestone markers, run HUD, splits table`.

---

### Task 8: Ranked run and results screens

**Files:**
- Create: `apps/web/src/screens/Ranked.tsx`, `Results.tsx`, and their `.module.scss`
- Test: `apps/web/test/screens/ranked.test.tsx`

**Interfaces:**
- Consumes: `useAppState`, `createRunController`, `rankedRunConfig`, `Keypad`, `DigitList`, `RunHud`, `SplitsTable`, `Feedback`
- Produces:
  - `Results` props: `{ record: RunRecord; pbBefore: RunRecord | null; bestSegmentsBefore: number[]; onAgain(): void }`
  - It shows: digits, lives left, duration, digits per second, accuracy, whether it's a new PB, whether today is now done, and the splits table.

- [ ] **Step 1: Write the failing tests.** They use a test `AppStateProvider` with an in-memory `saveRun` spy.
  - Typing the first 5 digits correctly shows the HUD count as 5.
  - Three wrong digits with the lockout elapsed (fake clock) end the run. Then `saveRun` is called once with `mode: "ranked"` and `threshold` equal to the state's threshold, and the Results screen shows "5".
  - In runway style, the digits show as pending until Enter.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - The pre-run screen shows today's threshold, PB and input style, plus Start.
  - During the run, the screen is the HUD plus the digit list plus the keypad, with no navigation chrome.
  - `onEvents` drives the feedback (haptics and sound).
- [ ] **Step 4:** Run `bun run test:web`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): ranked run and results`.

---

### Task 9: Complete-the-sequence and daily challenge screens

**Files:**
- Create: `apps/web/src/screens/Sequence.tsx`, `Challenge.tsx` (+ scss)
- Test: `apps/web/test/screens/sequence.test.tsx`

**Interfaces:**
- Consumes: `createSequenceController`, `sequenceConfig`, `challengeConfig`, `makePrompts`, `dailyChallengePrompts`, `mulberry32`, `sequenceResult`
- Produces:
  - The Sequence setup form: range from/to (validated 1..pi.length, with to − from + 1 ≥ shown + answer), shown length (1–50), answer length (1–50), prompt count (1–50).
  - The Challenge screen shows today's status (passed / attempts) and starts the 20 prompts seeded by `today()` and the uid.

- [ ] **Step 1: Write the failing tests.**
  - The setup form rejects a range too small for the lengths and shows the message "Range too small for these lengths".
  - A valid setup starts a run showing the prompt's shown digits.
  - The challenge for a fixed day and uid shows the same first prompt on two mounts.
  - Passing 16 of 20 shows "Passed". The record is saved with `challengePassed: true`.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement** both screens.
- [ ] **Step 4:** Run `bun run test:web`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): complete-the-sequence and daily challenge`.

---

### Task 10: Practice screen

**Files:**
- Create: `apps/web/src/screens/Practice.tsx` (+ scss)
- Test: `apps/web/test/screens/practice.test.tsx`

**Interfaces:**
- Consumes: `practiceRunConfig`, `scrambledGrid`, `keypadGrid`, `DigitList` `hint`
- Produces:
  - Practice options:
    - start digit, which is jump-to-digit (1..pi.length)
    - optional end digit
    - scramble (`off` / `perRun` / `perDigit`)
    - hint delay (off, or 1–30 s)
    - timer mode
  - All of these default from `profile` and can be changed per run without saving.

- [ ] **Step 1: Write the failing tests.**
  - Starting at 3201 shows the first entry at position 3201.
  - A wrong digit shows as flagged, and Backspace removes it.
  - With hint delay 2 s, after 2 s without input (fake clock) the faded hint equals `pi.at(cursor)`. It disappears on the next input.
  - `perDigit` scramble re-shuffles the grid after each digit.
  - `perRun` keeps one grid for the whole run.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `bun run test:web`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): practice mode with jump, scramble and hints`.

---

### Task 11: Chunk map, chunk detail (layout editor, pattern view, learn drills) and review

**Files:**
- Create: `apps/web/src/screens/ChunkMap.tsx`, `ChunkDetail.tsx`, `Review.tsx`; `apps/web/src/components/PatternView/*` (+ scss)
- Test: `apps/web/test/screens/chunks.test.tsx`, `apps/web/test/patternView.test.tsx`

**Interfaces:**
- Consumes: `chunkPercent`, `chunkRange`, `groupsOf`, `sectionsOf`, `parseChunkLayout`, `formatChunkLayout`, `updateBreaksSetting`, `LayoutError`, `patternPath`, `pickReviewChunks`, `errorWeights`, `practiceRunConfig`
- Produces:
  - **ChunkMap:** a tile per chunk from 1 to `max(frontier, chunks with progress) + 1`, showing a progress bar, mastered state and frontier highlight, plus a "Set as frontier" action.
  - **ChunkDetail:**
    - Shows the layout text, editable in a monospace textarea. On save it calls `parseChunkLayout`. Errors show `LayoutError.message`. A success calls `updateProfile({ layouts })` with `updateBreaksSetting`.
    - Shows the sections, each with a `PatternView` per group.
    - Drills, all with `mode: "learn"` and `chunkTarget: n`: group, section, whole chunk, and "run-up" (start 20 digits before the chunk, or at 1).
  - **Review:** a strategy (stale / errors / mixed) and a count from 1 to 10. Candidates are chunks 1..frontier−1, or chunk 1 if the frontier is 1. Chunks are drilled one after another, with `mode: "review"` and `chunkTarget: chunk`.
  - **PatternView:** `PatternView(p: { digits: string; grid: Grid })` is an SVG of the 3×4 key grid. It draws a polyline through `patternPath`, numbers the points, and uses a distinct marker when a digit repeats.

- [ ] **Step 1: Write the failing tests.**
  - The map shows chunk 1 at 100% when the derived chunks say so, and highlights the frontier tile.
  - **Layout editor:**
    - Saving a layout with an extra digit shows the error and doesn't call `updateProfile`.
    - A valid layout with a new line calls `updateProfile` with sections set and `changedAt` unchanged when only the sections changed.
  - A "group" drill starts at the group's `from`, with `chunkTarget = n`.
  - Review with "errors" lists chunks ordered by error weight.
  - `PatternView` for "159" on the phone grid has 3 points at the expected coordinates.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `bun run test:web`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): chunk map, chunk editor with pattern view, learn and review`.

---

### Task 12: Home, sign-in, pi reference and settings

**Files:**
- Create: `apps/web/src/screens/Home.tsx`, `SignIn.tsx`, `Reference.tsx`, `Settings.tsx` (+ scss)
- Test: `apps/web/test/screens/home.test.tsx`, `apps/web/test/screens/settings.test.tsx`, `apps/web/test/screens/reference.test.tsx`

**Interfaces:**
- Consumes: `useAppState`, `requestRolloverChange`, `rebaseReferenceBest`, `normalizeIdleTimeoutMs`, `signInWithProvider`, `signOutUser`
- Produces:
  - **Home** shows:
    - the streak count with a flame
    - freezes held
    - today's status: best ranked run (digits and lives), whether today's challenge is passed, and whether today is done
    - the threshold
    - buttons for Ranked, Challenge, Practice, Learn (opens the frontier chunk), Sequence, Review, Chunks, Reference and Settings
    - a "Signed in as guest, sign in to sync" banner for anonymous users
  - **Reference** shows lines of 100 digits with an index on each line and gaps per `digitGroup`. It has a jump-to-digit input that scrolls to and highlights the digit, and it renders only visible lines (windowed) for 100k digits.
  - **Settings:**
    - keypad layout, keypad size and hand offset, input style, timer, digit group, sound, haptics, idle timeout (1–15 min), hint delay, scramble, goal and frontier, each saved via `updateProfile`
    - "Day ends at" (0–4) via `requestRolloverChange`. A refusal shows "You can change this again on {availableOn}" or "Already set".
    - "Rebase reference best" via `rebaseReferenceBest`, with a message per refusal reason
    - sign out

- [ ] **Step 1: Write the failing tests.**
  - Home shows streak 3 and "Done today" for the matching derived state.
  - The guest banner shows for an anonymous user.
  - Settings: a rollover change inside the cooldown shows the date message and doesn't call `updateProfile`. A valid change calls it with the new history.
  - Rebase with no recent runs shows "No ranked runs in the last 30 days".
  - Reference: jumping to 762 highlights a digit whose text is "9", and fewer than 50 lines are rendered.
- [ ] **Step 2:** Run `bun run test:web`. Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `bun run test:web`. Expect PASS.
- [ ] **Step 5:** Commit: `feat(web): home, sign-in, pi reference, settings`.

---

### Task 13: Visual pass

**Files:**
- Modify: `apps/web/src/styles/*` and the `.module.scss` files
- Create: `apps/web/public/fonts/*` (self-hosted, with OFL license files)

- [ ] **Step 1:** Invoke the `unslop:unslop` skill on the app. It should find a direction from the product: speedrun splits, the Duolingo-like chunky pressable controls, and flat bold color.
  - Avoid purple gradients, glows-as-decoration, emoji labels and uppercase tracked labels.
  - Pick a font with clearly distinct digit shapes (e.g. tabular numbers, a slashed or dotted 0 is optional, and 1/7 must be distinguishable). Self-host it.
- [ ] **Step 2:** Apply the direction across the tokens and screens.
  - Keep every `data-*` hook and class the tests use.
  - Support light and dark through `prefers-color-scheme` and the tokens.
- [ ] **Step 3:** Run `bun run dev` with the emulators (`bunx firebase emulators:start --only firestore,auth --project demo-spidrun`).
  - Walk through a guest ranked run of at least 120 digits, a practice run with a scrambled keypad, and the chunk editor.
  - Check at a 360 px phone width and at a desktop width.
- [ ] **Step 4:** Run `bun run test:web && bun run lint && bun run build`. Expect PASS.
- [ ] **Step 5:** Commit: `style(web): visual design pass`.

---

### Task 14: Deploy workflow

**Files:**
- Create: `apps/web/wrangler.jsonc`, `.github/workflows/deploy-web.yml`, `docs/setup.md`

**Interfaces:**
- Produces:
  - **`wrangler.jsonc`:**
    - `name: "spidrun"`
    - `compatibility_date` set to the build date
    - `assets: { directory: "./dist", not_found_handling: "single-page-application" }`
    - no Worker script
  - **`deploy-web.yml`:**
    - Trigger: `workflow_run` of CI on `main` with conclusion `success`, plus `workflow_dispatch`.
    - Steps: checkout, setup-bun, `bun install --frozen-lockfile`, and `bun run build` with the `VITE_FIREBASE_*` repository variables.
    - Deploy: `cloudflare/wrangler-action` with `workingDirectory: apps/web` and the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets.
    - Then `bunx firebase deploy --only firestore:rules --project ${{ vars.FIREBASE_PROJECT_ID }}`, authenticated with the `FIREBASE_SERVICE_ACCOUNT` secret through `GOOGLE_APPLICATION_CREDENTIALS`.
    - Every step that needs a secret is skipped with a notice when it's missing, so the workflow stays green before setup.
  - **`docs/setup.md`:** the one-time owner checklist (below).

- [ ] **Step 1:** Write `wrangler.jsonc`. Run `bunx wrangler deploy --dry-run` in `apps/web` after `bun run build`. Expect it to list the assets with no errors.
- [ ] **Step 2:** Write `deploy-web.yml` and `docs/setup.md`. `docs/setup.md` should cover:
  1. Create a Firebase project on the Spark plan.
  2. Add a web app and copy its config into the repo *variables* `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` and `FIREBASE_PROJECT_ID`.
  3. Enable Firestore in production mode.
  4. Enable Auth providers: Anonymous, Google, and GitHub (create a GitHub OAuth App whose callback URL is the one Firebase shows).
  5. Add the authorized domains: `spidrun.<account>.workers.dev` and the custom domain.
  6. Create a service account with the "Firebase Rules Admin" role, and save its JSON key as the secret `FIREBASE_SERVICE_ACCOUNT`.
  7. Create a Cloudflare API token from the "Edit Cloudflare Workers" template, and save it with the account ID as the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- [ ] **Step 3:** Run `bun run lint`. Expect a clean result. Then `actionlint .github/workflows/*.yml` if available, expecting no errors.
- [ ] **Step 4:** Commit: `ci: deploy web to Cloudflare and firestore rules`.
