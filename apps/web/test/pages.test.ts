import { levelAt, overview, type Run, startSession } from "@spidrun/core";
import { describe, expect, test } from "vitest";

import type { Outcome } from "../src/account/account";
import { type Ending, pagesOf } from "../src/screens/result/endings";

const TALLY: Ending = {
    kind: "tally",
    digits: 12,
    spans: [[1, 12]],
    title: "",
    text: "",
    isGreat: false,
    actions: [],
};
const OFFER: Ending = { kind: "offer", chunk: 2, title: "", text: "", actions: [] };

interface Change {
    /** XP before and after. */
    xp?: [number, number];
    lit?: boolean;
    learned?: number[];
    mode?: Run["mode"];
}

function outcome({ xp = [0, 0], lit = false, learned = [], mode = "ranked" }: Change): Outcome {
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

    return {
        session: startSession({ id: "a", mode, lives: 3, steps: [{ kind: "type", from: 1, to: null }] }),
        run,
        before: { ...me, level: levelAt(xp[0]) },
        after: { ...me, level: levelAt(xp[1]), today: { ...me.today, done: lit } },
    };
}

const kinds = (change: Change, ending: Ending) => pagesOf(outcome(change), ending).map(({ kind }) => kind);

describe("the pages of a result", () => {
    test("only what happened gets one", () => {
        expect(kinds({}, TALLY)).toEqual(["tally"]);
        expect(kinds({ xp: [0, 12] }, TALLY)).toEqual(["tally", "level"]);
        expect(kinds({ xp: [0, 900], lit: true, learned: [1, 2] }, TALLY)).toEqual([
            "tally",
            "level",
            "medal",
            "streak",
        ]);
    });

    test("landing exactly on a new level counts as earned", () => {
        expect(kinds({ xp: [0, 400] }, TALLY)).toEqual(["tally", "level"]);
    });

    test("what is asked comes last", () => {
        expect(kinds({ xp: [0, 12], lit: true }, OFFER)).toEqual(["level", "streak", "offer"]);
    });

    test("showing what is known already names its chunks itself", () => {
        expect(kinds({ xp: [0, 12], learned: [1], mode: "place" }, TALLY)).toEqual(["tally", "level"]);
    });

    test("something left halfway only shows what doesn't happen every time", () => {
        expect(kinds({ xp: [0, 12] }, { kind: "back" })).toEqual([]);
        expect(kinds({ xp: [390, 402], lit: true }, { kind: "back" })).toEqual(["level", "streak"]);
        expect(kinds({ xp: [390, 402] }, { kind: "stay" })).toEqual(["level"]);
    });

    test("chunks learned together are named together", () => {
        const text = (learned: number[]) =>
            pagesOf(outcome({ learned }), TALLY).flatMap((page) =>
                page.kind === "medal" ? [page.text] : [],
            );

        expect(text([3])).toEqual(["Chunk 3 is learned."]);
        expect(text([3, 4, 5])).toEqual(["Chunks 3–5 are learned."]);
    });
});
