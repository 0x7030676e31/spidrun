# spidrun — Design

*2026-12-11 · status: approved*

spidrun ("speedrun" + π) is a Duolingo-style trainer for memorizing the digits of pi. It ships as a website and an Android APK, and the two sync through the user's account.

Items marked **(call)** are decisions Claude made that the owner has not explicitly confirmed yet.

---

## 1. Intent

- **Primary user: the owner.** A serious memorizer who has recited 3,200 digits before, has since forgotten much of it, and is aiming for about 3,500. Depth for serious memorizers comes before mass-market polish.
- **Secondary: anyone.** The site is public, the APK can be downloaded from it, and onboarding should be good enough that a stranger isn't lost.
- **Daily habit.** The app should pull you back every day with streaks, a calendar and a daily goal.
- **Practically free.** Cloudflare and Firebase free tiers; the domain is the only cost.

### Goals
- Train recall of pi across several modes, with configurable input.
- Learn new digits in 100-digit chunks, using numpad-pattern visualization.
- Track streaks, a daily calendar, PBs, and per-chunk progress, synced between web and Android.
- On Android, provide home-screen widgets and local reminders.

### Non-goals
- **No public leaderboards or any social features.** Cheating is trivial, so global rankings are meaningless. All data is private to its owner.
- **No backend code.** No Cloud Functions, servers, or anything that requires Firebase's pay-as-you-go plan.
- **No Play Store release** for now. Distribution is a sideloaded APK.

### Anti-goals (failures even if it "works")
- **Input that feels laggy or mushy.** Digits per second is a core stat, and touch latency would ruin it.
- **Effects that block or distract during a run.** No confetti, no mascot, and no overlays covering the keypad.
- **Losing streak or run data** to offline use or syncing between devices.
- **Web and Android disagreeing about rules or scores.**

---

## 2. Approaches considered

| Approach | Trade-off |
|---|---|
| **A. One SolidJS web app, wrapped with Capacitor for Android, plus a small native Kotlin layer for widgets** ✅ *chosen* | The game is built once and identical everywhere. It doesn't feel fully native, but that's mitigated (see §8). Widgets still need a little Kotlin. |
| B. Web app plus a separate native Kotlin/Compose app | Best Android feel, but every mode and screen is built twice, and rules can drift between the two. Too much duplication for a solo project that keeps growing. |
| C. Flutter for both | One codebase, but the web build is heavy and widgets still need native code. Gains nothing over A. |

**Picked by the owner:** A, with **SolidJS**. Its fine-grained reactivity means each keystroke updates only the digit that changed.

---

## 3. Architecture

```
spidrun/                    Bun workspace monorepo
├─ packages/core/           pure TypeScript game logic, no DOM, unit-tested (Vitest)
│    pi digits access · run engine (lives, input styles, scoring) · daily challenge generator
│    streak/day logic · chunk progress · stats (dps, accuracy, splits)
├─ apps/web/                SolidJS + Vite SPA → Cloudflare Pages (static)
│    └─ android/            Capacitor Android project + Kotlin widget module
└─ firebase/                firestore.rules + rules tests (emulator)
```

- **The rules live in `packages/core`.** The UI calls into it and never re-implements rules. This is how web and Android stay identical.
- **Backend:** Firebase Auth and Cloud Firestore on the free Spark plan, with nothing else.
- **Hosting:** Cloudflare Pages serves the SPA with a fallback for client-side routes, plus the APK and `version.json`.
- **Pi data:** the first 100,000 digits ship as a static text file. That's about 100 KB, or about 45 KB gzipped, and is lazy-loaded and cached.
  - A script generates it with two Machin-type formulas and writes it only if the two agree on every digit.
  - A unit test recomputes all 100,000 digits with a third, unrelated algorithm (Chudnovsky) and compares them to the file.
- **Digit indexing:** digit 1 is the first digit after the decimal point (3.**1**415…). The leading 3 is never counted or typed.

---

## 4. Accounts, data and sync

- **Sign-in:** OAuth through Firebase Auth, with Google and GitHub (call).
  - On Android, sign-in uses the native `@capacitor-firebase/authentication` plugin, because web OAuth popups don't work inside a web view.
- **Guest mode (call):** playing signed out uses a Firebase **anonymous account**, so the storage layer is the same as when signed in.
  - Signing in later links the anonymous account to the OAuth account.
  - If that OAuth account already has data (e.g. the owner on a second device), linking fails. In that case the guest's runs are copied into the existing account, then the summaries are recomputed. This is safe because runs are append-only.
- **Privacy:** each user's data lives only under `users/{uid}`. Firestore rules allow reads and writes only where `request.auth.uid == uid`, and there is no cross-user access.
- **Offline:** Firestore offline persistence is on, so runs work with no connection and sync later.

### Data model and storage format
Storage is kept small to stay well inside the free tier (1 GiB stored, 50k reads a day).

```
users/{uid}               profile doc: settings (incl. group breaks per chunk with changedAt,
                          goal, reference best, day-rollover hour, keypad…), frontier,
                          cached summary (streak, freezes, all-time best) — a cache only
users/{uid}/log/{YYYY-MM} { runs: string[] }: that month's runs, each one a packed record
```

- **Packed run records:**
  - binary: a version byte, then varint fields (mode, input style, lives left, start digit, end position, correct digits, duration, createdAt, local day, threshold, chunk target, challenge result)
  - delta-encoded split times (in centiseconds) and mistake positions
  - encoded as base64url
  - about 100–200 bytes per run

  Digits per second and accuracy are recalculated, not stored. The version byte allows format changes later.
- **Appending:** new runs are added with `arrayUnion`. Two offline devices then merge on the server instead of overwriting each other, and re-sending the same record is harmless. A month holds thousands of runs, well under the 1 MiB document limit.
- **Reads:** a new device loads a year of history in 12 reads. After that, Firestore's offline cache handles it.
- **The log is the only real data.** Day summaries, streaks, bests, chunk progress and `lastPracticedAt` are all calculated from the runs log plus settings.
  - Changing a chunk's group breaks stores a `changedAt`. Attempts from runs before it are ignored, which is how a breaks change resets that chunk's progress.
- **Scale:** at 20 runs a day you'd use about 1 MB a year.

**The conflict rule protects anti-goal 3.**
- Runs are append-only, and merging them with `arrayUnion` means no overwrites. The rules only allow log updates that keep every existing entry.
- Anything derived from runs can always be rebuilt, so a stale cache is never the only copy of anything.

---

## 5. Daily loop: streak, calendar and "done for today"

A day is **done** if **either** of these happens:
1. **Ranked run:** you reach at least **50% of your all-time best ranked digit count**.
2. **Daily sequence challenge:** you pass it (see §6.2).

Streak rules:
- **Day boundary:** local midnight by default. A **"day ends at"** setting can move it from 00:00 up to 04:00, so anything played before that hour counts for the previous day.
  - A change to the setting applies from the next day onward, and it can be changed **at most once every 30 days**.
  - The day is stamped on the run when it's saved, so traveling or changing the setting never rewrites history.
- **A run belongs to the day it started on.** A run from 23:40 to 00:25 counts for the earlier day.
- **Freezes:** you earn 1 freeze for every 7 streak days and can hold up to 2. A freeze is spent automatically when you miss a day.
- **Today can only go up, and past days are final.** During the day, the best run and the challenge mark can only improve. At local midnight the day is finalized and never recomputed. Each run also stores the threshold that applied when it was played, so a later PB or a reset of the reference best can't flip a past day.
- **Reference best (enforced):** for a returning memorizer, 50% of an old peak can be unreachable. So the reference best used by the 50% rule can be **rebased**, but never set to an arbitrary number.
  - A rebase sets it to your best ranked run of the last 30 days, today included.
  - It's only allowed when that's lower than the current reference, and at most once every 30 days.
  - Later ranked results raise it again automatically.
  - Your all-time best record is kept.
- **Fixed rules, not settings:** 3 lives, the 800 ms lockout, the 6 h cap, freeze rules, the daily challenge rules and the 50% rule. Core builds every ranked, sequence and challenge config itself, so the UI can't pass other values. The idle timeout is clamped to whole minutes between 1 and 15. Practice settings are free, because practice never affects streaks.

Each calendar day shows:
- **The best ranked run of the day:** highest digit count, with more lives left breaking a tie. It's styled by quality:
  - **perfect** (3 lives left)
  - **2 lives left**
  - **1 life left**
- **A challenge mark** if the challenge was passed.
- **Both**, when both happened.

---

## 6. Modes

### Shared settings
- **Input style:** applies to every mode.
  - **Classic:** each digit is checked the moment it's pressed.
  - **Runway:** digits go into a visible buffer that you can inspect and backspace, then you submit. The buffer is checked left to right. Digits before the first error are accepted. In ranked modes, the error costs a life and the rest of the buffer is discarded.
- **Timer:** show it live, or hide it until the end.
- **Live stats:** digits per second, accuracy %, digit count, and, in ranked, comparison to your PB.
- **Custom goal:** a target digit count or time. When you reach it you get a marker, and you can choose to keep going.

### 6.1 Ranked: from memory
- Recite starting at digit 1. You have **3 lives**, and a run ends when all of them are lost.
- In **classic** style, a wrong digit costs a life and briefly locks input (call: about 800 ms). This way one slip can't burn several lives in a row.
- **No pause in ranked.** Leaving the app doesn't stop the clock.
- **Idle timeout:** default 5 minutes, adjustable from 1 to 15. After that long without input, the run ends automatically. The end time is set to the last keypress, so dead time doesn't count toward duration or digits per second.
- **Hard cap: 6 hours.** A sanity limit. When it triggers, the run ends with the reason "time limit".
- **Splits:** a split every 100 digits (each chunk), compared against your PB. Green means ahead, red means behind, and gold marks your best-ever segment. The results screen shows all splits.
- Your best run of the day feeds the calendar, and your best overall sets the PB.
- **One shared PB** across classic and runway. Each run records which input style it used, for stats only.
- **Only ranked runs set the all-time best.** Practice, Learn and chunk progress never touch it.

### 6.2 Complete the sequence
- **You configure:**
  - the digit range (start–end)
  - how many digits are shown as the prompt
  - how many digits you must type next
- **3 lives.** A wrong digit costs a life and fails that prompt.
- **Daily challenge variant:**
  - It has **20 prompts** and **no lives**. It's **passed at 80% or more**, meaning at least 16 of the 20 prompts fully correct. A wrong digit fails that prompt, and the challenge moves on to the next.
  - **Early on (call):** while half your best is under 100, the window is your whole recited range, capped at 100 and at least 20 digits. In other words, `max(⌊best/2⌋, min(max(best, 20), 100))`. The window never shrinks as your best grows.
  - The window is derived from your best, by default the first half (digits 1 to ⌊best/2⌋).
  - Prompts are seeded by the date plus your uid, so retries the same day get the same set. Unlimited attempts are allowed, and the day counts as passed if any attempt passes (call).
  - Prompt and answer lengths are 10 digits shown and 10 to type (call).

### 6.3 Practice (no lives, flagged errors, backspace allowed)
- Wrong digits are shown as wrong. Nothing ends the run.
- **Options:**
  - **Scrambled keypad:** the key positions are shuffled per run or per digit. This trains recall of the digits themselves rather than finger patterns.
  - **Jump to digit:** start anywhere.
  - **Hint after n seconds:** after n seconds of hesitation (n set by you), the next digit fades in.
  - Practice a specific chunk or group.
- Practice digits count toward the day's `practiceDigits` stat, but not toward "done".

### 6.4 Learn (chunks)
- Pi is divided into **fixed 100-digit chunks** (1–100, 101–200, …).
- **You define your own groups within each chunk** by editing it as plain text. A space starts a new group and a newline starts a new **section**, for example:
  ```
  5820974944 592307 8164062862
  0899862803 4825342117 0679
  ```
  The digits must stay exactly the chunk's digits, so only the spacing can change. The default is groups of 10 with no sections.
  - Sections are drillable units of their own.
  - Groups are the unit for mastery. Changing only the sections keeps mastery, while changing the groups resets it.
- **Pattern view:** each group is drawn as a path over the numpad. The path uses **the same keypad layout you type on**, so the shapes match your muscle memory.
- **Drills:**
  - each group on its own
  - the whole chunk
  - recitation into the chunk from a little before it
- **Frontier:** your current learning chunk. You set it yourself, separately from your historical best, so you can restart from wherever your memory actually is now.

### 6.5 Chunk map page
- A Duolingo-style grid or list of chunks. Each one has a catchy progress bar, the frontier is highlighted, and tapping a chunk opens it.
- **Progress definition (call):**
  - A group counts as mastered after 3 clean passes in a row.
  - Only **Learn drills and practice runs aimed at that chunk or group** count. Ranked runs don't, otherwise one long recitation would master everything.
  - A chunk's percentage is the share of its groups that are mastered, and errors can lower it again.
  - Editing a chunk's group breaks resets that chunk's progress.
  - Chunk progress is entirely separate from the all-time best.

### 6.5a Chunk review runs
A practice run that picks chunks for you instead of a fixed range. You choose a strategy:
- **Stale:** chunks you haven't practiced in the longest time (from `lastPracticedAt`).
- **Error-prone:** chunks with the most errors, weighted toward recent ones. Errors come from all modes, ranked included, by mapping each run's `mistakes[]` positions to chunks. Ranked runs *inform* which chunks are weak, but never count toward mastery.
- **Mixed (default, call):** a blend of the two, plus not-yet-mastered chunks behind the frontier.

You also set the number of chunks, and whether to drill whole chunks or only their weakest groups. Like any chunk practice, review runs count toward chunk progress.

### 6.6 Profile
- Your private profile shows:
  - all-time best (ranked)
  - current and longest streak
  - total digits typed
  - a chunk-map summary
  - **Goal:** a target digit count you set (e.g. 3,500). The profile shows two progress bars toward it:
    - all-time best as a percentage of the goal
    - chunks mastered as a percentage of the chunks needed to reach the goal (call)

    It also shows how many digits are left to go. When you reach the goal, you're prompted to set a new one.
- **Share:** generates an image card on the device (best, goal progress, streak, chunk progress, a mini calendar), shared through the system share sheet (Web Share API on the web, Capacitor Share on Android), or downloaded.
- **No discoverable or public profiles** for now. Sharing is image-only.

### 6.7 Progression tab
- **Calendar:** as in §5.
- **All-time best over time:** a step graph.
- **Statistics:**
  - digits per second and accuracy trends
  - digits per day
  - run counts by mode
  - lives-left distribution of ranked runs
  - most-missed digit positions (from `mistakes[]`)
  - chunk-map progress over time (call: the builder may extend this list)

### 6.8 Your month / year in pi (recap)
- A **recap story** like the year-end summaries some apps do: a sequence of full-screen cards you tap through. It's generated on the device from your runs, and appears for each finished month and for the year (available from early January).
- **Example cards:**
  - digits typed
  - best run and PB gains
  - longest streak
  - perfect-run days
  - fastest digits per second
  - most-practiced chunk
  - your "nemesis digit position"
  - the calendar heatmap
  - one closing summary card
- Each card, and the summary, can be **exported as an image and shared** through the same share pipeline as §6.6.
- The style follows §7: bold flat color per card, with no confetti.

### 6.9 Pi reference
- A plain, browsable list of pi's digits, formatted the same way as the run list (§7): gaps every 10 and breaks every 100.
- Jump to a digit, with an index shown on each line.

---

## 7. Visual design

- **Duolingo-like:** chunky rounded buttons with a 3D bottom edge that squishes on press, bold flat colors, big friendly type, and bouncy but quick motion. No mascot and no confetti.
- **The speedrun identity:** splits and PB comparison (green, red, gold) are the app's signature look.
- **Submitted digit list:** a small gap every 10 digits (setting: 10 or 20) and a bigger gap or line break every 100.
- **Milestones at 20, 100, 500 and 1000** appear as glowing markers on the digit list, with the color stepping up by tier: 20 soft, 100 amber, 500 violet, 1000 white-gold.
  - 500 and 1000 feel special but stay simple: the marker pulses once and then settles into a glow, a light sweeps back along the list, the timer or count text briefly takes the tier color, and a distinct haptic and a short sound play.
  - Nothing ever covers the keypad or blocks input, and markers stay visible when you scroll back.
- **Combo / streak heat:** the combo counter's color warms as the run goes on and as digits per second rise.
- **Keypad options:**
  - phone (123 on top) or calculator (789 on top)
  - offset for left or right hand
  - key size
  - scrambled (practice)
- **Sound:** short sounds for keys and milestones, with a mute toggle.
- **Avoid the generic AI-generated look:** use the `unslop` skill when building and polishing screens, so the UI gets its own character rather than defaults like purple gradients and glows.
- **Libraries (call):** `solid-motionone` for animation and `@solidjs/router`. Styling approach is left to the builder.

---

## 8. Android specifics

- **Input feel:**
  - keys fire on `pointerdown`, with `touch-action: manipulation` and no click handlers on the keypad
  - Capacitor Haptics on every key, a light tick for correct and a heavier buzz for wrong
  - only `transform` and `opacity` are animated during a run
- **Native polish:** edge-to-edge display, a themed status bar, a proper back-button stack, and a native splash screen. Test on a low-end device early.
- **Widgets** (Kotlin, Jetpack Glance) show:
  - streak count and flame
  - today's status (done or not, best run, challenge mark)
  - a tap target that opens the app

  The web layer writes a small JSON snapshot to native shared storage through Capacitor Preferences after every run and sync, then asks the widget to refresh.
- **Notifications:** local only, using the Capacitor Local Notifications plugin.
  - a daily reminder at a time you choose
  - an evening "streak at risk" reminder if the day isn't done yet

  Both are scheduled on the device, with no push server.
- **Updates:** the app checks `/version.json` on the site at launch. If a newer version exists, it prompts you to download the APK from the site.
  - The APK signing key must be backed up. Losing it means users have to uninstall and reinstall.

---

## 9. Tooling (approved)

**Repo and code**
- **Repo:** public, at `github.com/0x7030676e31/spidrun`.
- **Code style:**
  - Biome: double quotes, semicolons, 4-space indent
  - imports grouped as external, then a blank line, then local
  - a blank line between function bodies and between unrelated declarations

  `CLAUDE.md` records the style.
- **Bun:** workspaces, installs and scripts.
- **TypeScript:** strict mode.
- **Vite:** dev server and build.
- **Vitest:** tests, run through Bun.
- **Biome:** lint and format.

**Web app**
- **UI:** SolidJS, with `@solidjs/router` for routing and `solid-motionone` for animation.
- **Styling:** SCSS modules (`sass-embedded`), with CSS custom properties for runtime theme values.
- **Charts:** uPlot.
- **Share images:** the Canvas API.
- **Sound:** the Web Audio API.
- **Fonts:** self-hosted.

**Backend**
- Firebase JS SDK, using Auth and Firestore.
- Rule tests with `firebase-tools` and `@firebase/rules-unit-testing`.

**Android**
- **Capacitor:** wraps the web app, with the plugins `@capacitor-firebase/authentication`, `haptics`, `local-notifications`, `preferences`, `share`, `status-bar`, `splash-screen` and `app`.
- **Widgets:** Kotlin + Jetpack Glance.
- **Build:** Gradle on JDK 21.

**CI/CD on GitHub Actions** (all builds and deploys happen on GitHub)
- `ci.yml` runs on every push and pull request: lint, type check, unit tests, and the Firestore rules emulator tests.
- `deploy-web.yml` runs on push to `main`:
  - deploys the site to Cloudflare Pages through `wrangler-action`
  - deploys the Firestore rules
  - generates `version.json` from the latest release tag
- `release-android.yml` runs on a `v*` tag:
  - builds a signed APK and attaches it to a GitHub Release
  - triggers the web deploy
- The site links to `releases/latest/download/spidrun.apk`.
- **Secrets:**
  - Cloudflare: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
  - Firebase: `FIREBASE_SERVICE_ACCOUNT`
  - APK signing: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`

## 10. Left to the builder

- CSS approach, component structure, and the exact animation timings and colors, within §7.
- Sound assets.
- CI/CD setup (e.g. GitHub Actions building the web app and APK).
- Exact layout and sizes of the widgets.
- Firestore index needs, and batching or throttling of writes.

## 11. Future ideas (not yet designed)

Collected on 2026-12-12. None changes Plan 2. Each gets its own brainstorm when its plan comes up.

- **Share links with embeds (Plan 4).** A link for a run, profile or progression that unfurls on Discord and similar apps.
  - An encoded run is about 127 characters, so the link can carry the run itself, and the page needs no database read.
  - Embeds need Open Graph tags rendered on the server. A small Cloudflare Worker script can fill them in from the link, with no backend and still within the free tier.
  - Profiles stay private: a link is a snapshot, not access to the account.
- **Share, download, send (Plan 4).** The Web Share API in the browser and the Capacitor share plugin on Android, using the same share images.
- **Quests (after Plan 4).** Duolingo-like quests. The reward is open; streak freezes are the obvious candidate, which would touch the streak rules. Quest progress can be derived from runs like everything else.
- **Voice mode (own plan).** Recite digits into the mic, with offline speech recognition in several languages. The engine already takes timed digit actions, so speech is another input source and the rules don't change. Open questions: offline recognition on web and Android, and whether its latency is fair for timed ranked runs. Practice first.
- **Keypad layout options (Plan 2, Task 13).** Size of the Backspace and Enter keys, next to the existing keypad size and hand settings.
