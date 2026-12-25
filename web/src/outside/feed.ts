import {
    addDays,
    aimOf,
    type DayAhead,
    type DayKey,
    daysAhead,
    type Entry,
    levelAt,
    nextUp,
    type Overview,
    type Plans,
    type Prefs,
    type Run,
    reviewDue,
} from "@spidrun/core";

import { count } from "../lib/format";
import { heatOf } from "../lib/heat";
import type { Theme } from "../lib/settings";
import { nextStep } from "../lib/words";

/** Where the phone can open the app: "review:12" and "stats:pace:30" say more about it. */
export interface Shortcut {
    id: "run" | "lesson" | "review";
    name: string;
    route: string;
}

/** Off when null or false. `daily` is a time: "18:30". */
export interface Wanted {
    daily: string | null;
    streak: boolean;
}

/** What `Feed.kt` reads. Everything is worked out here, so the phone only has to draw it. */
export interface Feed {
    version: 2;
    theme: Theme;
    /** Nothing was ever typed. */
    isNew: boolean;
    level: { level: number; left: number; share: number };
    goal: { best: number; at: number };
    days: (DayAhead & { heat: { ink: string; outer: readonly string[]; core: string } })[];
    reminders: Wanted;
    shortcuts: Shortcut[];
}

export interface Known {
    overview: Overview;
    runs: readonly Run[];
    entries: readonly Entry[];
    plans: Plans;
    prefs: Prefs;
}

function shortcutsFor({ overview, plans }: Known): Shortcut[] {
    const next = nextUp(overview.learning, plans);
    const due = reviewDue(overview.recall, overview.today.day);
    const { title, label } = nextStep(next, plans);

    return [
        ...(overview.fresh ? [] : [{ id: "run", name: "Start a run", route: "run" } as const]),
        {
            id: "lesson",
            name: overview.fresh
                ? "First lesson"
                : label === "Continue"
                  ? `Continue ${title.toLowerCase()}`
                  : title,
            route: "lesson",
        },
        ...(due
            ? [
                  {
                      id: "review",
                      name: `Review chunk ${count(due.chunk.chunk)}`,
                      route: `review:${due.chunk.chunk}`,
                  } as const,
              ]
            : []),
    ];
}

export function feedOf(known: Known, theme: Theme, reminders: Wanted): Feed {
    const { overview, runs, entries, prefs } = known;
    const { level, into, needs } = overview.level;
    const best = overview.best.ranked;

    return {
        version: 2,
        theme,
        isNew: overview.fresh,
        level: { level, left: needs - into, share: into / needs },
        goal: { best, at: aimOf(prefs, best).at },
        days: daysAhead(runs, entries, overview.today.day).map((day) => {
            const { ink, icon } = heatOf(Math.max(1, day.streak));
            const [outer, core] = icon;

            return { ...day, heat: { ink, outer: typeof outer === "string" ? [outer] : outer, core } };
        }),
        reminders,
        shortcuts: shortcutsFor(known),
    };
}

/** `frozen` is one of the days off, and `streak` counts the days around it. */
const EXAMPLE = { days: 365, off: [2, 13, 29, 30, 47, 61, 62], frozen: 2, streak: 12, xp: 29_200 } as const;

/** A year of someone who started small, to show what a widget will look like. */
export function exampleFeed(theme: Theme, today: DayKey, now: number): Feed {
    const runs = Array.from({ length: EXAMPLE.days }, (_, i): Run | null => {
        const back = EXAMPLE.days - 1 - i;
        // Slow at first, and most of it in the last months.
        const grown = (i / (EXAMPLE.days - 1)) ** 2;
        const wave = Math.sin(i * 2.3) + Math.sin(i * 0.9);
        const to = Math.round((18 + 170 * grown) * (0.82 + 0.13 * wave));
        const at = new Date(`${today}T12:00:00`);
        at.setDate(at.getDate() - back);

        return (EXAMPLE.off as readonly number[]).includes(back) || (back > 90 && back % 9 === 4)
            ? null
            : {
                  id: `example-${i}`,
                  mode: "ranked",
                  day: `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`,
                  at: Math.min(at.getTime(), now),
                  from: 1,
                  to,
                  ms: to * (620 - 216 * grown - 24 * wave),
                  slips: Array.from(
                      { length: Math.max(1, Math.round(to * (0.07 - 0.036 * grown))) },
                      () => 1,
                  ),
                  splits: [],
                  goal: 10,
                  earned: [[1, to]],
                  clean: [],
                  aided: [],
                  bonus: [],
                  learned: [],
                  checkpoints: [],
                  xp: 0,
                  coins: 0,
              };
    }).filter((run) => run !== null);
    const { level, into, needs } = levelAt(EXAMPLE.xp);
    const best = Math.max(...runs.map(({ to }) => to));
    const { ink, icon } = heatOf(EXAMPLE.streak);

    return {
        version: 2,
        theme,
        isNew: false,
        level: { level, left: needs - into, share: into / needs },
        goal: { best, at: 250 },
        days: daysAhead(runs, [], today).map((day) => ({
            ...day,
            streak: EXAMPLE.streak,
            marks: { ...day.marks, [addDays(today, -EXAMPLE.frozen)]: "frozen" },
            heat: { ink, outer: typeof icon[0] === "string" ? [icon[0]] : icon[0], core: icon[1] },
        })),
        reminders: { daily: null, streak: false },
        shortcuts: [],
    };
}
