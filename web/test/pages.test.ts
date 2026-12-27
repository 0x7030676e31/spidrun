import { type ItemId, levelAt, type Mode, overview, type Run, startSession } from "@spidrun/core";
import { describe, expect, test } from "vitest";

import type { Outcome } from "../src/account/account";
import { type Ending, endingOf, pagesOf } from "../src/screens/result/endings";
import { factsOf } from "../src/screens/result/Facts";

const TALLY: Ending = {
    kind: "tally",
    digits: 12,
    spans: [[1, 12]],
    title: "",
    text: "",
    isGreat: false,
    actions: [],
};
const OFFER: Ending = { kind: "offer", chunk: 2, lesson: TALLY, actions: [] };
const SLIP: Ending = { kind: "slip", position: 1, furthest: 0, title: "", text: "", actions: [] };

interface Change {
    /** XP before and after. */
    xp?: [number, number];
    lit?: boolean;
    learned?: number[];
    /** Digits typed without a slip, from the first one. */
    typed?: number;
    mode?: Run["mode"];
    /** The best ranked run before and after. */
    best?: [number, number];
}

function outcome({
    xp = [0, 0],
    lit = false,
    learned = [],
    typed = 0,
    mode = "ranked",
    best = [0, 0],
}: Change): Outcome {
    const me = overview([], "2026-12-23");
    const run: Run = {
        id: "a",
        mode,
        day: "2026-12-23",
        at: 0,
        from: 1,
        to: 12,
        ms: null,
        slips: [],
        splits: [],
        goal: null,
        earned: [],
        clean: [],
        aided: [],
        bonus: [],
        learned,
        checkpoints: [],
        xp: 0,
        coins: 0,
    };

    const { achievements } =
        typed > 0 ? overview([{ ...run, to: typed, earned: [[1, typed]] }], run.day) : me;

    return {
        session: startSession({ id: "a", mode, lives: 3, steps: [{ kind: "type", from: 1, to: null }] }),
        run,
        before: { ...me, level: levelAt(xp[0]), best: { ...me.best, ranked: best[0] } },
        after: {
            ...me,
            level: levelAt(xp[1]),
            best: { ...me.best, ranked: best[1] },
            today: { ...me.today, done: lit },
            achievements,
        },
    };
}

const kinds = (change: Change, ending: Ending, aim: number | null = null) =>
    pagesOf(outcome(change), ending, aim).map(({ kind }) => kind);

describe("the pages of a result", () => {
    test("only what happened gets one", () => {
        expect(kinds({}, TALLY)).toEqual(["tally"]);
        expect(kinds({ xp: [390, 402] }, TALLY)).toEqual(["tally", "level"]);
        expect(kinds({ xp: [0, 900], lit: true }, TALLY)).toEqual(["tally", "level", "streak"]);
    });

    test("XP has the same page whether it brings a new level or not", () => {
        expect(kinds({ xp: [0, 12] }, TALLY)).toEqual(["tally", "level"]);
        expect(kinds({ xp: [0, 400] }, TALLY)).toEqual(["tally", "level"]);
    });

    test("every new best on the way to the goal walks on, and none after it", () => {
        expect(kinds({ best: [80, 80] }, TALLY, 100)).toEqual(["tally"]);
        expect(kinds({ best: [80, 99] }, TALLY, 100)).toEqual(["tally", "goal"]);
        expect(kinds({ best: [80, 100] }, TALLY, 100)).toEqual(["tally", "goal"]);
        expect(kinds({ best: [100, 140] }, TALLY, 100)).toEqual(["tally"]);
    });

    test("a ranked run that comes close to the best one is run again on the way to the goal", () => {
        const pages = (to: number, by: Mode = "ranked", flags: number[] = []) => {
            const short = outcome({ best: [80, 80] });

            return pagesOf({ ...short, run: { ...(short.run as Run), mode: by, to } }, TALLY, 100, flags);
        };

        expect(pages(60)[1]).toEqual({ kind: "goal", at: 100, from: 80, to: 80, run: 60 });
        expect(pages(80)[1]).toMatchObject({ run: 80 });
        expect(pages(39)).toHaveLength(1);
        // The road starts at the last flag, so that is further.
        expect(pages(60, "ranked", [50])).toHaveLength(1);
        expect(pages(70, "ranked", [50])).toHaveLength(2);
        expect(pages(60, "mercy")).toHaveLength(1);
    });

    test("a goal nobody picked is nothing to reach", () => {
        expect(kinds({ best: [80, 100] }, TALLY)).toEqual(["tally"]);
    });

    test("a checkpoint has a moment of its own the first time, and a short page after that", () => {
        const { run, before, after } = outcome({ mode: "checkpoint" });
        const session = {
            ...startSession({
                id: "a",
                mode: "checkpoint",
                lives: 3,
                steps: [{ kind: "type", from: 1101, to: 1105 }],
            }),
            complete: true,
        };
        const ending = (checkpoints: number[]) =>
            endingOf({ session, run: { ...(run as Run), checkpoints }, before, after }, {});

        expect(ending([1])).toMatchObject({
            kind: "checkpoint",
            index: 1,
            text: "Digits 2,001–3,000 are open.",
        });
        expect(ending([])).toMatchObject({ kind: "page", text: "Digits 1,001–2,000 still hold." });
    });

    test("achievements come right after what was done, all on one page", () => {
        const change: Change = { typed: 1000, xp: [390, 402] };
        const [, reached] = pagesOf(outcome(change), TALLY, null);

        expect(kinds(change, TALLY)).toEqual(["tally", "reached", "level"]);
        expect(kinds(change, { kind: "back" })).toEqual(["reached", "level"]);
        expect(reached?.kind === "reached" && reached.steps.length).toBeGreaterThan(1);
    });

    test("what is only ever earned gets a page, but not a headband of the streak or something bought", () => {
        const { before, after, ...rest } = outcome({ lit: true });
        const now = new Set<ItemId>([...before.owned, "book", "band-pink", "cap"]);

        expect(pagesOf({ ...rest, before, after: { ...after, owned: now } }, TALLY, null)).toEqual([
            TALLY,
            { kind: "earned", items: ["book"] },
            { kind: "streak" },
        ]);
    });

    test("what is asked comes last", () => {
        expect(kinds({ xp: [390, 402], lit: true }, OFFER)).toEqual(["tally", "level", "streak", "offer"]);
    });

    test("showing what is known already names its chunks itself", () => {
        expect(kinds({ xp: [390, 402], learned: [1], mode: "place" }, TALLY)).toEqual(["tally", "level"]);
    });

    test("something left halfway only shows what doesn't happen every time", () => {
        expect(kinds({ xp: [0, 12] }, { kind: "back" })).toEqual([]);
        expect(kinds({ xp: [390, 402], lit: true }, { kind: "back" })).toEqual(["level", "streak"]);
    });

    test("a perfect pass that slipped says so first", () => {
        expect(kinds({ xp: [0, 12] }, SLIP)).toEqual(["slip"]);
        expect(kinds({ xp: [390, 402] }, SLIP)).toEqual(["slip", "level"]);
    });
});

describe("a perfect pass that slipped", () => {
    const slipAt = (reached: number, furthest = 0) => {
        const { session, before, ...rest } = outcome({ mode: "pass" });

        return endingOf(
            {
                ...rest,
                session: { ...session, from: 1701, reached, lives: 0 },
                before: { ...before, learning: { ...before.learning, furthest } },
            },
            {},
        );
    };

    test("says how far it came and which digit was missed", () => {
        expect(slipAt(1762)).toMatchObject({ title: "62 of 100", position: 1763 });
        expect(slipAt(1762, 40)).toMatchObject({ text: "Your furthest yet." });
        expect(slipAt(1762, 80)).toMatchObject({ text: "Your best is 80.", furthest: 80 });
        expect(slipAt(1700)).toMatchObject({ title: "Right at the start" });
    });
});

describe("the numbers of a session", () => {
    const played = (mode: Run["mode"], slips: number[] = []) => {
        const { run } = outcome({ mode });

        return run ? factsOf({ ...run, ms: 50_000, earned: [[1, 100]], slips }) : [];
    };

    test("there are two, each with what it is", () => {
        expect(played("ranked", [7])).toEqual([
            ["0:50", "time"],
            ["2.0", "per second"],
        ]);
        expect(played("learn")).toEqual([
            ["100", "from memory"],
            ["0:50", "time"],
        ]);
    });

    test("how much was right is only told after a mistake, where mistakes never end it", () => {
        const labels = (mode: Run["mode"], slips = [7]) => played(mode, slips).map(([, label]) => label);

        expect(labels("review", [])).toEqual(["time", "per second"]);

        for (const mode of ["practice", "review", "sequence"] as const) {
            expect(labels(mode)).toEqual(["per second", "correct"]);
        }

        for (const mode of ["ranked", "mercy", "pass", "place", "checkpoint", "learn"] as const) {
            expect(labels(mode)).not.toContain("correct");
        }
    });
});
