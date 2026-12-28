# spidrun

A trainer for memorizing the digits of pi. Learn a few each day, type them back from memory, and see how far you get.

**[spidrun.com](https://spidrun.com)** · **[Android app (APK)](https://github.com/0x7030676e31/spidrun/releases/latest/download/spidrun.apk)**

## What's in it

- **Learn:** pi in chunks of 100 digits, four sections each. Every group of digits is a path over the keypad, and it's learned once you type it from memory without a mistake. Fives don't suit you? Group the digits your own way.
- **Perfect pass:** a whole chunk from memory without a mistake.
- **Ranked:** recite from the first digit with three lives. The third mistake ends the run, and the digit you reached is your score. No Mercy gives you one life.
- **Practice:** review the chunks that are due, complete a sequence from somewhere in pi, or type freely.
- **Streak:** a lesson or the day's goal in Ranked keeps it, and a freeze covers a missed day.
- **Quests, levels, achievements and chests:** they pay coins and boosters, and coins buy clothes for Rho the hamster. There's nothing to buy with money.
- **Your goal:** set the digit you want to reach and watch Rho walk the way there.
- **Look up digits:** the first 100,000 digits, with search.

You can play as a guest and sign in with Google or GitHub later to sync across devices. Your runs are private to you, and there are no leaderboards. Everything you type works offline and syncs when you're back online.

## Android

The Android app is the same game with home screen widgets, reminders and vibration. It isn't on the Play Store: download [spidrun.apk](https://github.com/0x7030676e31/spidrun/releases/latest/download/spidrun.apk), open it and allow the install when Android asks. The app tells you when a newer version is out.

## Source layout

There's no backend code. The app is a static site, and the data lives in Firebase.

| Directory | Contents |
|-----------|----------|
| `core` | Every game rule, in pure TypeScript with no DOM: scoring, learning, streaks, rewards and run records. |
| `web` | SolidJS, Vite and SCSS modules. Served by Cloudflare Workers as static assets. |
| `web/android` | The Capacitor project that wraps the web app as the Android APK. |
| `firebase` | Firestore security rules and their emulator tests. |

The UI calls into `core` and never re-implements a rule, so every client scores runs the same way.

## License

The code is under the [MIT license](LICENSE). The name Spidrun, its logo and the drawings of Rho the hamster aren't part of it: please use your own for anything you publish. The fonts in `web/public/fonts` are under the SIL Open Font License, and [spidrun.com/licenses.txt](https://spidrun.com/licenses.txt) lists everything else the app is built with.
