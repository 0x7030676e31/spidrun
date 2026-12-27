import { describe, expect, test } from "vitest";

import {
    checkpointChests,
    chunkSpan,
    type Mode,
    medalAfter,
    medalCoins,
    medalsOf,
    openingOf,
    overview,
    passChests,
    type Run,
    raisedIn,
    raisePay,
    type Span,
} from "../src";

const TODAY = "2026-12-22";
let made = 0;

/** A run that typed `spans`, as often as they are there. */
function run(mode: Mode, spans: Span[], over: Partial<Run> = {}): Run {
    made++;

    return {
        id: `run-${made}`,
        mode,
        day: TODAY,
        at: made * 1000,
        from: Math.min(...spans.map(([from]) => from)),
        to: Math.max(...spans.map(([, to]) => to)),
        ms: null,
        slips: [],
        splits: [],
        goal: null,
        earned: spans,
        clean: [],
        aided: [],
        bonus: [],
        learned: [],
        checkpoints: [],
        xp: 0,
        coins: 0,
        ...over,
    };
}

const learn = (...chunks: number[]): Run => run("pass", [[1, 100 * chunks.length]], { learned: chunks });
const times = (count: number, span: Span): Span[] => Array.from({ length: count }, () => span);
/** Practice of one chunk for `xp`. */
const practice = (chunk: number, xp: number): Run => run("practice", times(xp / 100, chunkSpan(chunk)));

describe("medals", () => {
    test("the run that proves a chunk gives it Bronze and no XP", () => {
        expect(medalsOf([learn(1)])).toEqual([{ chunk: 1, xp: 0, medal: "bronze" }]);
    });

    test("nothing counts before a chunk is learned", () => {
        const early = practice(1, 5000);

        expect(medalsOf([early])).toEqual([]);
        expect(medalsOf([early, learn(1)])).toEqual([{ chunk: 1, xp: 0, medal: "bronze" }]);
    });

    test.each([
        ["learn", 100],
        ["practice", 100],
        ["review", 120],
        ["ranked", 125],
        ["mercy", 150],
    ] as const)("%s pays its own XP", (mode, xp) => {
        expect(medalsOf([learn(1), run(mode, [[1, 100]])])[0]?.xp).toBe(xp);
    });

    test("boosters and finished sections don't count", () => {
        const learned = learn(1);
        const boosted = run("practice", [[1, 100]], { xp: 90_000, bonus: [[1, 100]] });

        expect(medalsOf([learned, boosted])[0]?.xp).toBe(100);
    });

    test("a long run is shared out between the chunks it went through", () => {
        const medals = medalsOf([learn(1, 2, 3), run("ranked", [[51, 210]])]);

        expect(medals.map(({ xp }) => xp)).toEqual([62, 125, 12]);
    });

    test("parts of an XP add up", () => {
        const learned = learn(1);
        const four = [1, 2, 3, 4].map(() => run("ranked", [[1, 1]]));

        expect(medalsOf([learned, ...four])[0]?.xp).toBe(5);
    });

    test.each([
        [900, "bronze"],
        [1000, "silver"],
        [3000, "gold"],
        [10_000, "emerald"],
        [30_000, "diamond"],
        [60_000, "amethyst"],
        [100_000, "ruby"],
        [160_000, "sapphire"],
        [249_900, "sapphire"],
        [250_000, "crown"],
        [400_000, "crown"],
    ] as const)("%i XP is %s", (xp, medal) => {
        expect(medalsOf([learn(1), practice(1, xp)])[0]).toEqual({ chunk: 1, xp, medal });
    });

    test("the order the runs come in doesn't matter", () => {
        const runs = [learn(1, 2), practice(2, 1200), practice(1, 3000)];

        expect(medalsOf([...runs].reverse())).toEqual(medalsOf(runs));
    });

    test("there is nothing after the Crown", () => {
        expect(medalAfter("bronze")?.id).toBe("silver");
        expect(medalAfter("crown")).toBeNull();
    });
});

describe("what medals pay", () => {
    test("each rank pays the first time any chunk gets there, also when several come at once", () => {
        const slow = medalsOf([learn(1), practice(1, 1000), practice(1, 2000), practice(1, 7000)]);
        const quick = medalsOf([learn(1), practice(1, 10_000)]);

        expect(medalCoins(quick)).toBe(25 + 50 + 75);
        expect(medalCoins(slow)).toBe(medalCoins(quick));
        expect(medalCoins(medalsOf([learn(1)]))).toBe(0);
    });

    test("a second chunk with the same medal brings nothing more", () => {
        const one = [learn(1, 2), practice(1, 3000)];

        expect(medalCoins(medalsOf([...one, practice(2, 3000)]))).toBe(medalCoins(medalsOf(one)));
    });

    test("the overview has their coins", () => {
        const runs = [learn(1), practice(1, 3000)];

        expect(overview(runs, TODAY).coins).toBe(overview([learn(1)], TODAY).coins + 75);
    });
});

describe("chunks that went up", () => {
    const before = [learn(1, 2, 3), practice(2, 900)];
    const after = [
        ...before,
        run("ranked", [[1, 300], ...times(30, [101, 200]), ...times(8, [1, 100])]),
        run("pass", [[301, 400]], { learned: [4] }),
    ];
    const raises = raisedIn(medalsOf(before), medalsOf(after));

    test("are told with the best medal last, without those just learned", () => {
        expect(raises).toEqual([
            { chunk: 1, from: "bronze", to: "silver" },
            { chunk: 2, from: "bronze", to: "gold" },
        ]);
        expect(raisePay(medalsOf(before), medalsOf(after))).toBe(75);
    });

    test("are none when nothing changed", () => {
        expect(raisedIn(medalsOf(before), medalsOf(before))).toEqual([]);
        expect(raisePay(medalsOf(before), medalsOf(before))).toBe(0);
    });
});

describe("the chest of a perfect pass", () => {
    const chest = (chunk: number) => ({ id: `pass:${chunk}`, tier: "plain" });

    test("each chunk learned in one go brings one", () => {
        expect(passChests([learn(1), learn(2)])).toEqual([chest(1), chest(2)]);
    });

    test("once, however often it is learned", () => {
        expect(passChests([learn(1), learn(1), practice(1, 300)])).toEqual([chest(1)]);
    });

    test("showing what was known before brings none", () => {
        const shown = run("place", [[1, 300]], { learned: [1, 2, 3] });

        expect(passChests([shown, learn(4)])).toEqual([chest(4)]);
    });

    test("it waits until it is opened", () => {
        const [first] = passChests([learn(1)]);

        if (!first) {
            throw new Error("there is no chest");
        }

        const opened = openingOf(first, { ups: [], coins: 40, extras: [] }, TODAY);

        expect(overview([learn(1)], TODAY).chests).toEqual([first]);
        expect(overview([learn(1)], TODAY, [opened]).chests).toEqual([]);
    });
});

describe("the chest of a checkpoint", () => {
    const passed = (index: number, mode: Mode = "checkpoint") =>
        run(mode, [[index * 1000 + 1, index * 1000 + 250]], { checkpoints: [index] });
    const chest = (index: number) => ({ id: `checkpoint:${index}`, tier: "silver" });

    test("each one that was passed brings one, once", () => {
        expect(checkpointChests([passed(0), passed(1), passed(0)])).toEqual([chest(0), chest(1)]);
    });

    test("one that was failed or run again brings none", () => {
        expect(checkpointChests([run("checkpoint", [[1, 120]])])).toEqual([]);
    });

    test("showing what was known before brings none", () => {
        expect(checkpointChests([passed(0, "place"), passed(1)])).toEqual([chest(1)]);
    });

    test("it waits with the other chests until it is opened", () => {
        const [first] = checkpointChests([passed(0)]);

        if (!first) {
            throw new Error("there is no chest");
        }

        const opened = openingOf(first, { ups: [], coins: 90, extras: [] }, TODAY);

        expect(overview([passed(0)], TODAY).chests).toEqual([first]);
        expect(overview([passed(0)], TODAY, [opened]).chests).toEqual([]);
    });
});
