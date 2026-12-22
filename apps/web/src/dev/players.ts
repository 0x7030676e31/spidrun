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
    /** Yesterday's No Mercy runs, oldest first. */
    mercy?: readonly number[];
    /** Digits missed yesterday, each in its whole chunk, oldest first. */
    slipped?: readonly number[];
}

function runsOf(
    { learned, sections = 0, checkpoints, ranked = [], mercy = [], slipped = [] }: Progress,
    today: DayKey,
    now: number,
): Run[] {
    const passed = checkpoints ?? Math.floor(learned / CHECKPOINT_EVERY);
    const old = { day: addDays(today, -1), at: now - 24 * HOUR };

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
            .map((groups) => run("learn", spanOf(groups), { ...old, bonus: [spanOf(groups)] })),
        ...ranked.map((best, i) => {
            const back = ranked.length - i;

            return run("ranked", [1, best], {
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
    ];
}

const player = (name: string, progress: Progress): Player => ({
    name,
    runs: (today, now) => runsOf(progress, today, now),
});

const MONTH = upTo(23).map((day) => Math.round(900 + 700 * Math.sin(day * 1.7) ** 2 + day));

export const PLAYERS = {
    new: { name: "First visit", runs: () => [] },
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
    ready: player("Ready for a perfect pass", { learned: 17, sections: 4, ranked: MONTH }),
    checkpoint: player("At a checkpoint", { learned: 10, checkpoints: 0, ranked: [310, 402, 388] }),
    all: player("Knows all 100,000", { learned: 1000, ranked: [9400] }),
} satisfies Record<string, Player>;

export type PlayerId = keyof typeof PLAYERS;
