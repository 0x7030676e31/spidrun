# spidrun

A daily trainer for memorizing the digits of pi. Learn them in chunks, drill the ones that slip, and put in one ranked run a day to keep your streak.

**[spidrun.com](https://spidrun.com)** · **[Android app (APK)](https://github.com/0x7030676e31/spidrun/releases/latest/download/spidrun.apk)**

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

## Android

The Android app is the same game, with native sign-in, vibration on every key and the system back button. It isn't on the Play Store: download [spidrun.apk](https://github.com/0x7030676e31/spidrun/releases/latest/download/spidrun.apk), open it and allow the install when Android asks. The app tells you when a newer version is out. Your runs sync with the website through your account.

## Source layout

There's no backend code. The app is a static site, and the data lives in Firebase.

| Directory | Contents |
|-----------|----------|
| `packages/core` | Every game rule, in pure TypeScript with no DOM: scoring, streaks, chunks and run records. |
| `apps/web` | SolidJS, Vite and SCSS modules. Served by Cloudflare Workers as static assets. |
| `apps/web/android` | The Capacitor project that wraps the web app as the Android APK. |
| `firebase` | Firestore security rules and their emulator tests. |

The UI calls into `core` and never re-implements a rule, so every client scores runs the same way.
