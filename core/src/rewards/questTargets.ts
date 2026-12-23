export const QUEST_KINDS = [
    "learn",
    "digits",
    "run",
    "mercy",
    "row",
    "speed",
    "review",
    "sequence",
    "chunks",
] as const;
export type QuestKind = (typeof QUEST_KINDS)[number];

/** Three of a day, each worth more than the one before. */
export const QUEST_LEVELS = ["easy", "medium", "hard"] as const;
export type QuestLevel = (typeof QUEST_LEVELS)[number];

/** What the targets of a day follow, as it was when the day began. */
export interface Form {
    /** Digits learned. They never go down, so they hold the targets up. */
    learned: number;
    /** New digits left before the next checkpoint. */
    fresh: number;
    /** Digits typed on a usual day. */
    usual: number;
    /** The best of the last days played: a run, a No Mercy run, and digits in a row without a slip. */
    best: number;
    mercy: number;
    row: number;
    /** The fastest hundred digits, in ms, if there is one. */
    quick: number | null;
    /** Chunks that need a review. */
    due: number;
}

type Three = readonly [easy: number | null, medium: number | null, hard: number | null];
/** What a level's target is made from; each kind reads them its own way. */
type Numbers = readonly [number, number, number];

const NONE: Three = [null, null, null];

const between = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const inSteps = (step: number, n: number): number => Math.floor(n / step) * step;

/** Down to a number that looks chosen: bigger numbers go in bigger steps. */
function round(n: number): number {
    const step = n < 50 ? 5 : n < 100 ? 10 : n < 250 ? 25 : n < 1000 ? 50 : 100;

    return inSteps(step, n);
}

const each = (
    [easy, medium, hard]: readonly [Numbers, Numbers, Numbers],
    make: (...of: Numbers) => number,
): Three => [make(...easy), make(...medium), make(...hard)];

/** Leaves out what asks for more than there is. */
const upTo = (most: number, [easy, medium, hard]: Three): Three => {
    const kept = (n: number | null): number | null => (n !== null && n <= most ? n : null);

    return [kept(easy), kept(medium), kept(hard)];
};

/**
 * What every kind asks for at every level, and null where it isn't offered. Each comes from what the player learned and
 * how they play, so a learned chunk moves it a little.
 */
export function questTargets(form: Form): Record<QuestKind, Three> {
    const { learned, quick } = form;
    const chunks = Math.floor(learned / 100);
    const run = Math.max(form.best, learned / 4);
    const alone = Math.max(form.mercy, learned / 10);
    const clean = Math.max(form.row, learned / 8);
    const goal = Math.max(10, run / 2);

    const seconds = (times: number): number => {
        const s = Math.max(20, (times * (quick ?? 0)) / 1000);

        return s > 40 ? Math.ceil(s / 5) * 5 : Math.ceil(s);
    };

    return {
        learn: upTo(
            form.fresh,
            each(
                [
                    [25, 0.5, 75],
                    [50, 1, 150],
                    [100, 1, 200],
                ],
                (from, per, most) => inSteps(25, Math.min(from + chunks * per, most)),
            ),
        ),
        digits: each(
            [
                [0.5, 100, 750],
                [1, 200, 1500],
                [1.5, 300, 2500],
            ],
            (share, from, most) =>
                round(Math.min(Math.max(share * form.usual, from * (1 + learned / 1000)), most)),
        ),
        run:
            run > 0
                ? [null, round(between(1.25 * goal, 20, 1500)), round(between(1.5 * goal, 30, 2000))]
                : NONE,
        mercy:
            chunks > 0
                ? [null, round(between(0.5 * alone, 20, 750)), round(between(0.75 * alone, 40, 1200))]
                : NONE,
        row: [
            round(between(0.25 * clean, 25, 250)),
            round(between(0.5 * clean, 50, 500)),
            chunks > 0 ? round(between(0.75 * clean, 100, 1000)) : null,
        ],
        speed: quick === null ? NONE : [seconds(1.5), seconds(1.3), seconds(1.1)],
        review: upTo(
            form.due,
            each(
                [
                    [1, 40, 3],
                    [2, 20, 6],
                    [3, 10, 10],
                ],
                (from, per, most) => Math.min(from + Math.floor(chunks / per), most),
            ),
        ),
        sequence:
            chunks > 0
                ? each(
                      [
                          [5, 1 / 3, 20],
                          [15, 1 / 2, 40],
                          [30, 1, 60],
                      ],
                      (from, per, most) => inSteps(5, Math.min(from + chunks * per, most)),
                  )
                : NONE,
        chunks: upTo(
            chunks,
            each(
                [
                    [0.1, 2, 5],
                    [0.2, 4, 10],
                    [0.3, 6, 15],
                ],
                (share, from, most) => between(Math.floor(chunks * share), from, most),
            ),
        ),
    };
}
