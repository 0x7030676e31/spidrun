# spidrun

A daily trainer for memorizing the digits of pi. Learn them in chunks, drill the ones that slip, and put in one ranked run a day to keep your streak.

**[spidrun.com](https://spidrun.com)**

## What's in it

- **Ranked:** recite from memory with 3 lives and no pause. Splits every 100 digits are compared with your personal best. Your best ranked run of the day keeps your streak going.
- **Learn:** pi split into 100-digit chunks. Group each chunk your own way, see every group drawn as a path over the keypad, and drill it until it sticks.
- **Complete the sequence:** you're shown a stretch of digits and type what comes next. There's also a daily challenge.
- **Practice:** no lives, mistakes are flagged, and backspace is allowed.
- **Review:** goes back over the chunks you practiced least recently, or the ones you get wrong most often.
- **Reference:** the first 100,000 digits, with jump-to-position.
- **Streaks and freezes:** a calendar of past days, and a freeze earned every 7 days that covers a missed day.
- **Profile:** your stats, a goal, and light, dark or system theme.

Each user's runs are private to them, and there are no leaderboards. You can play as a guest and sign in with Google or GitHub later to sync across devices. Runs work offline and sync when you're back online.

## How it's built

There's no backend code. The app is a static site, and the data lives in Firebase.

| Part | Stack |
|------|-------|
| `packages/core` | Every game rule, in pure TypeScript with no DOM: scoring, streaks, chunks and run records. |
| `apps/web` | SolidJS, Vite and SCSS modules. Served by Cloudflare Workers as static assets. |
| `firebase` | Firestore security rules and their emulator tests. |

The UI calls into `core` and never re-implements a rule, so every client scores runs the same way.

## Development

You need [Bun](https://bun.sh). The rules tests also need Java, for the Firebase emulator.

```sh
bun install
bun run dev            # web app on localhost
bun run test           # core tests
bun run test:web       # web tests
bun run test:rules     # Firestore rules, in the emulator
bun run lint           # Biome
bun run typecheck
bun run build
```

To run against local emulators instead of a real project, copy `apps/web/.env.example` to `apps/web/.env` and start them:

```sh
bunx firebase emulators:start --only firestore,auth --project demo-spidrun
```

The digits come from `packages/core/data/pi-100k.txt`. Run `bun run gen:pi` to regenerate it.

## Deployment

On every push to `main`, CI runs lint, the type check, the tests and the build. When CI passes, the deploy workflow publishes the site to Cloudflare and deploys the Firestore rules. It reads the Firebase web config from repository variables, and the Cloudflare and Firebase deploy credentials from repository secrets. When any of these are missing, the matching step is skipped.
