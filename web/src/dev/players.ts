import {
    addDays,
    CHECKPOINT_EVERY,
    CHUNK,
    chunkOf,
    chunkSpan,
    type DayKey,
    DEFAULT_PLAN,
    type Mode,
    type Run,
    type Span,
    sectionsOf,
    spanOf,
} from "@spidrun/core";

/** Someone with saved runs, to look at the app through. */
export interface Player {
    name: string;
    runs: (today: DayKey, now: number) => Run[];
}

const HOUR = 3_600_000;
const upTo = (count: number, first = 1): number[] => Array.from({ length: count }, (_, i) => first + i);

let made = 0;

function run(mode: Mode, [from, to]: Span, over: Partial<Run>): Run {
    return {
        id: `dev-${made++}`,
        mode,
        day: "",
        at: 0,
        from,
        to,
        ms: (to - from + 1) * 420,
        slips: [],
        splits: [],
        goal: null,
        earned: [[from, to]],
        clean: [[from, to]],
        aided: [],
        bonus: [],
        learned: [],
        checkpoints: [],
        xp: (to - from + 1) * CHUNK,
        coins: 100,
        ...over,
    };
}

interface Progress {
    learned: number;
    /** Sections done in the chunk after those. */
    sections?: number;
    /** One less than what is due leaves a checkpoint open. */
    checkpoints?: number;
    /** Best ranked run on each day before today, oldest first. Every one reached that day's goal. */
    ranked?: readonly number[];
    /** Days before today without a run, however many `ranked` there are. */
    missed?: readonly number[];
    /** Yesterday's No Mercy runs, oldest first. */
    mercy?: readonly number[];
    /** Today's best ranked run, a minute ago. */
    today?: number;
    /** The last of the sections was done today. */
    lesson?: boolean;
    /** Digits missed yesterday, each in its whole chunk, oldest first. */
    slipped?: readonly number[];
}

function runsOf(
    {
        learned,
        sections = 0,
        checkpoints,
        ranked = [],
        missed = [],
        mercy = [],
        slipped = [],
        today: played,
        lesson = false,
    }: Progress,
    today: DayKey,
    now: number,
): Run[] {
    const passed = checkpoints ?? Math.floor(learned / CHECKPOINT_EVERY);
    // A lesson keeps a streak too, so there was none on a day that is missed.
    const back = upTo(missed.length + 1).find((day) => !missed.includes(day)) ?? 1;
    const old = { day: addDays(today, -back), at: now - back * 24 * HOUR };

    return [
        ...(learned > 0
            ? [
                  run("place", [1, learned * CHUNK], {
                      ...old,
                      learned: upTo(learned),
                      checkpoints: upTo(passed, 0),
                  }),
              ]
            : []),
        ...sectionsOf(DEFAULT_PLAN, learned + 1)
            .slice(0, sections)
            .map((groups, i) =>
                run("learn", spanOf(groups), {
                    ...(lesson && i === sections - 1 ? { day: today, at: now - 120_000 } : old),
                    bonus: [spanOf(groups)],
                }),
            ),
        ...ranked.flatMap((best, i) => {
            const back = ranked.length - i;

            return missed.includes(back)
                ? []
                : run("ranked", [1, best], {
                      day: addDays(today, -back),
                      at: now - back * 24 * HOUR,
                      goal: Math.min(best, 10),
                      coins: 2000,
                  });
        }),
        ...slipped.map((pos, i) => {
            const [from, to] = chunkSpan(chunkOf(pos));

            return run("practice", [from, to], {
                ...old,
                at: old.at + 100 + i,
                slips: [pos],
                clean: [
                    [from, pos - 1],
                    [pos + 1, to],
                ],
            });
        }),
        ...mercy.map((best, i) => run("mercy", [1, best], { ...old, at: old.at + i, goal: best })),
        ...(played ? [run("ranked", [1, played], { day: today, at: now - 60_000, goal: 10 })] : []),
    ];
}

/** The same made-up numbers every time. */
function seeded(seed: number): () => number {
    let at = seed;

    return () => {
        at = (at * 16_807) % 2_147_483_647;

        return at / 2_147_483_647;
    };
}

/** A year of playing most days: getting further, faster and more careful, with days off and short days. */
function longRuns(today: DayKey, now: number): Run[] {
    const random = seeded(7);
    const runs: Run[] = [];
    const learned = 36;

    for (let back = 400; back >= 0; back--) {
        const grown = 1 - back / 400;
        const goal = Math.round(20 + 700 * grown ** 1.4);
        // The last weeks have a full week, a short day and a day off.
        const rest = back === 9 || (back > 21 && random() > 0.74 + 0.16 * grown);
        const falls = back === 6 || (back > 21 && random() < 0.13);
        const at = now - back * 24 * HOUR;
        const day = addDays(today, -back);
        const slipsIn = (digits: number): number[] =>
            upTo(Math.round(digits * (0.07 - 0.045 * grown) * (0.4 + random()))).map((i) => i * 11);
        const add = (mode: Mode, span: Span, over: Partial<Run> = {}): void => {
            const digits = span[1] - span[0] + 1;
            const ms = Math.round((digits / (1.6 + 1.6 * grown + 0.6 * random())) * 1000);
            const slips = slipsIn(digits);
            runs.push(run(mode, span, { day, at: at + runs.length, ms, slips, coins: 0, ...over }));
        };

        if (rest) {
            continue;
        }

        const chunk = Math.max(1, Math.ceil(learned * grown));

        if (random() < 0.7) {
            const first = chunkSpan(chunk)[0] + 25 * Math.floor(4 * random());
            add("learn", [first, first + 24], {
                earned: [
                    [first, first + 24],
                    [first, first + 24],
                ],
            });
        }

        if (random() < 0.35) {
            add("practice", chunkSpan(chunk));
        }

        if (falls) {
            add("ranked", [1, Math.max(5, Math.round(goal * 0.6))], { goal });
        } else {
            for (const _ of upTo(1 + Math.floor(2.4 * random()))) {
                add("ranked", [1, Math.round(goal * (1 + 1.1 * random()))], { goal });
            }
        }

        if (random() < 0.25) {
            add("mercy", [1, Math.round(12 + 240 * grown * random())], { goal });
        }
    }

    return [
        run("place", [1, learned * CHUNK], {
            day: addDays(today, -400),
            at: 0,
            learned: upTo(learned),
            checkpoints: upTo(3, 0),
            ms: null,
            earned: [],
        }),
        ...runs,
    ];
}

const player = (name: string, progress: Progress): Player => ({
    name,
    runs: (today, now) => runsOf(progress, today, now),
});

/** Practice of the first chunks for this much XP each, all at once. */
function practised(xp: readonly number[], today: DayKey, now: number): Run[] {
    return xp.map((all, i) =>
        run("practice", chunkSpan(i + 1), {
            day: addDays(today, -1),
            at: now - 20 * HOUR + i,
            earned: Array.from({ length: all / CHUNK }, () => chunkSpan(i + 1)),
            xp: 0,
        }),
    );
}

const medalist = (name: string, xp: readonly number[]): Player => ({
    name,
    runs: (today, now) => [
        ...runsOf({ learned: 36, sections: 1, ranked: MONTH }, today, now),
        ...practised(xp, today, now),
    ],
});

const MONTH = upTo(23).map((day) => Math.round(900 + 700 * Math.sin(day * 1.7) ** 2 + day));

export const PLAYERS = {
    new: { name: "First visit", runs: () => [] },
    first: player("One lesson in", { learned: 0, sections: 1 }),
    week: player("First week, chunk 4", {
        learned: 3,
        sections: 1,
        ranked: [31, 44, 40, 73, 118, 130],
        mercy: [12, 57],
    }),
    month: player("A month in, chunk 18", {
        learned: 17,
        sections: 3,
        ranked: MONTH,
        mercy: [88, 141, 64, 268, 120],
        slipped: [288, 1213, 642],
    }),
    climber: player("Went further again and again", {
        learned: 17,
        sections: 3,
        ranked: [
            22, 41, 40, 73, 66, 118, 130, 180, 172, 260, 390, 388, 530, 700, 690, 930, 1180, 1310, 1390, 1240,
        ],
        today: 1612,
    }),
    played: player("A month in, played today", {
        learned: 17,
        sections: 3,
        ranked: MONTH,
        mercy: [88, 141],
        today: 412,
    }),
    finished: player("A month in, all done today", {
        learned: 17,
        sections: 2,
        ranked: MONTH,
        mercy: [88, 141],
        today: 1204,
        lesson: true,
    }),
    snack: player("A month in, a short run today", {
        learned: 17,
        sections: 3,
        ranked: MONTH,
        today: 141,
    }),
    year: { name: "More than a year in", runs: longRuns },
    medals: medalist(
        "Every medal",
        [
            412_300, 263_800, 171_000, 104_000, 61_200, 98_700, 33_000, 45_100, 12_400, 10_900, 27_000, 3400,
            3000, 7100, 8800, 5200, 1000, 1900, 2500, 1200, 1400, 600, 300,
        ],
    ),
    near: medalist(
        "Just short of better medals",
        [2800, 800, 249_800, 800, 9800, 29_800, 59_800, 99_800, 159_800, 800],
    ),
    streak: player("In a streak for a year", {
        learned: 36,
        ranked: upTo(370).map((day) => 700 + day),
        today: 1204,
    }),
    kept: player("Kept by a freeze", { learned: 5, ranked: MONTH.slice(0, 12), missed: [1] }),
    lost: player("Just lost a streak", { learned: 5, ranked: MONTH.slice(0, 20), missed: [1, 2, 3] }),
    ready: player("Ready for a perfect pass", { learned: 17, sections: 4, ranked: MONTH }),
    checkpoint: player("At a checkpoint", { learned: 10, checkpoints: 0, ranked: [310, 402, 388] }),
    all: player("Knows all 100,000", { learned: 1000, ranked: [9400] }),
} satisfies Record<string, Player>;

export type PlayerId = keyof typeof PLAYERS;
