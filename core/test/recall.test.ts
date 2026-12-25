import { describe, expect, test } from "vitest";

import {
    chunkSpan,
    daysBetween,
    dueOn,
    learningOf,
    type Mode,
    nextReview,
    type Run,
    recallOf,
    reviewDue,
    type Span,
} from "../src";

let made = 0;

function run(day: string, [from, to]: Span, over: Partial<Run> & { mode?: Mode } = {}): Run {
    made++;

    return {
        id: `r${made}`,
        mode: "practice",
        day,
        at: made,
        from,
        to,
        ms: null,
        slips: [],
        splits: [],
        goal: null,
        earned: [[from, to]],
        clean: [[from, to]],
        aided: [],
        bonus: [],
        learned: [],
        checkpoints: [],
        xp: 0,
        coins: 0,
        ...over,
    };
}

const learn = (day: string, ...chunks: number[]): Run[] =>
    chunks.map((chunk) => run(day, chunkSpan(chunk), { mode: "pass", learned: [chunk] }));

/** `chunk` typed whole with one slip at its nth digit. */
function slipIn(day: string, chunk: number, nth: number): Run {
    const [from, to] = chunkSpan(chunk);
    const at = from + nth - 1;

    return run(day, [from, to], {
        slips: [at],
        clean: [
            [from, at - 1],
            [at + 1, to],
        ],
    });
}

const chunk = (runs: Run[], n: number) => recallOf(runs).chunks.find((one) => one.chunk === n);

describe("when a chunk comes back", () => {
    test("the day after it was learned, then later with every flawless recall", () => {
        const runs = learn("2026-12-01", 1);
        const dues = [chunk(runs, 1)?.due];

        for (const day of ["2026-12-02", "2026-12-05", "2026-12-12", "2026-12-26", "2027-01-25"]) {
            runs.push(run(day, [1, 100]));
            dues.push(chunk(runs, 1)?.due);
        }

        expect(dues).toEqual([
            "2026-12-02",
            "2026-12-05",
            "2026-12-12",
            "2026-12-26",
            "2027-01-25",
            "2027-02-24",
        ]);
    });

    test("typing it again on the same day changes nothing", () => {
        const runs = [...learn("2026-12-01", 1), run("2026-12-01", [1, 100]), run("2026-12-01", [1, 100])];

        expect(chunk(runs, 1)?.due).toBe("2026-12-02");
    });

    test("any mode counts, but only the whole chunk in one go", () => {
        const runs = [...learn("2026-12-01", 1, 2), run("2026-12-02", [1, 199], { mode: "ranked" })];

        expect(chunk(runs, 1)?.due).toBe("2026-12-05");
        expect(chunk(runs, 2)).toMatchObject({ due: "2026-12-02", last: "2026-12-02" });
    });

    test("a slip or a Peek brings it back the next day and starts over", () => {
        const known = [...learn("2026-12-01", 1), run("2026-12-02", [1, 100]), run("2026-12-05", [1, 100])];
        expect(chunk(known, 1)?.due).toBe("2026-12-12");

        const slipped = [...known, slipIn("2026-12-06", 1, 40)];
        expect(chunk(slipped, 1)?.due).toBe("2026-12-07");
        expect(chunk([...slipped, run("2026-12-07", [1, 100])], 1)?.due).toBe("2026-12-08");

        const peeked = run("2026-12-06", [1, 100], {
            aided: [[41, 45]],
            earned: [
                [1, 40],
                [46, 100],
            ],
            clean: [
                [1, 40],
                [46, 100],
            ],
        });
        expect(chunk([...known, peeked], 1)?.due).toBe("2026-12-07");
    });

    test("slips from before it was learned are forgotten with the pass", () => {
        const runs = [slipIn("2026-12-01", 1, 7), ...learn("2026-12-01", 1)];

        expect(chunk(runs, 1)).toMatchObject({ weak: null, due: "2026-12-02" });
    });

    test("is due from that day on", () => {
        const [only] = recallOf(learn("2026-12-01", 1)).chunks;

        expect(
            only && [dueOn(only, "2026-12-01"), dueOn(only, "2026-12-02"), dueOn(only, "2027-03-01")],
        ).toEqual([false, true, true]);
    });
});

describe("what comes first", () => {
    test("a weak chunk, then whatever has waited longest", () => {
        const runs = [
            ...learn("2026-12-01", 1, 2, 3),
            ...learn("2026-12-03", 4),
            run("2026-12-04", chunkSpan(1)),
            slipIn("2026-12-05", 4, 12),
        ];

        expect(recallOf(runs).chunks.map((one) => one.chunk)).toEqual([4, 2, 3, 1]);
    });

    test("only what is learned is in it", () => {
        const runs = [...learn("2026-12-01", 1), run("2026-12-02", chunkSpan(7))];

        expect(recallOf(runs).chunks.map((one) => one.chunk)).toEqual([1]);
    });

    test("a hundred that was shown with a slip is weak", () => {
        const shown = run("2026-12-01", [1, 230], {
            mode: "place",
            learned: [1, 2],
            slips: [150],
            clean: [
                [1, 149],
                [151, 230],
            ],
        });

        expect(recallOf([shown]).chunks).toMatchObject([
            { chunk: 2, weak: { position: 150, peeked: false } },
            { chunk: 1, weak: null },
        ]);
    });
});

describe("weak places", () => {
    test("the latest first, each once, until typed right", () => {
        const runs = [
            run("2026-12-01", [1, 60], {
                slips: [20, 50, 20],
                clean: [
                    [1, 19],
                    [21, 49],
                    [51, 60],
                ],
            }),
            run("2026-12-02", [300, 320], {
                slips: [310],
                clean: [
                    [300, 309],
                    [311, 320],
                ],
            }),
        ];
        expect(recallOf(runs).weak.map(({ position }) => position)).toEqual([310, 20, 50]);

        const mended = run("2026-12-03", [16, 25], { mode: "sequence" });
        expect(recallOf([...runs, mended]).weak.map(({ position }) => position)).toEqual([310, 50]);
    });

    test("a group that was peeked at is weak from its first digit", () => {
        const peeked = run("2026-12-01", [1, 10], { aided: [[6, 10]], earned: [[1, 5]], clean: [[1, 5]] });

        expect(recallOf([peeked]).weak).toEqual([{ position: 6, peeked: true }]);
    });

    test("runs count in the order they were finished, whatever order they arrive in", () => {
        const slipped = slipIn("2026-12-02", 1, 5);
        const fixed = run("2026-12-03", [1, 100]);

        expect(
            recallOf([fixed, ...learn("2026-12-01", 1), slipped].sort((a, b) => b.at - a.at)).weak,
        ).toEqual([]);
    });
});

test("typing it in a sequence moves no lesson", () => {
    expect(learningOf([run("2026-12-01", [11, 20], { mode: "sequence" })]).clean).toEqual([]);
});

describe("what to review next", () => {
    test("what is due comes before what slipped today, and something always does", () => {
        const runs = [...learn("2026-12-01", 1, 2), slipIn("2026-12-05", 1, 40)];
        const next = (day: string) => nextReview(recallOf(runs), day)?.chunk;

        expect(next("2026-12-05")).toBe(2);
        expect(next("2026-12-06")).toBe(1);
        expect(nextReview(recallOf(learn("2026-12-01", 4)), "2026-12-01")?.chunk).toBe(4);
        expect(nextReview(recallOf([]), "2026-12-01")).toBeUndefined();
    });
});

test("days are counted on the calendar, also over the end of a year", () => {
    expect(daysBetween("2026-12-22", "2026-12-22")).toBe(0);
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(daysBetween("2026-03-29", "2026-03-28")).toBe(-1);
});

describe("the review that Today shows", () => {
    const review = (day: string, n: number): Run => run(day, chunkSpan(n), { mode: "review" });
    const due = (runs: Run[], day: string) => {
        const found = reviewDue(recallOf(runs), day);

        return found && { chunk: found.chunk.chunk, isFirst: found.isFirst };
    };
    const learned = learn("2026-12-01", 1, 2);

    test("is there from the day after a chunk was learned, before anything new", () => {
        expect(due([], "2026-12-01")).toBeNull();
        expect(due(learned, "2026-12-01")).toBeNull();
        expect(due(learned, "2026-12-02")).toEqual({ chunk: 1, isFirst: true });
    });

    test("steps back once one was done that day, and leads again the next day", () => {
        const runs = [...learned, review("2026-12-02", 1)];

        expect(due(runs, "2026-12-02")).toEqual({ chunk: 2, isFirst: false });
        expect(due(runs, "2026-12-03")).toEqual({ chunk: 2, isFirst: true });
    });

    test("goes when nothing is due", () => {
        const runs = [...learned, review("2026-12-02", 1), review("2026-12-02", 2)];

        expect(due(runs, "2026-12-02")).toBeNull();
    });
});
