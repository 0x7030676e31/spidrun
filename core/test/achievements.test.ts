import { describe, expect, test } from "vitest";

import {
    type Achievement,
    achievementsOf,
    claimable,
    claimedChests,
    type Entry,
    itemOf,
    ledgerOf,
    nextStep,
    overview,
    type Run,
    recallOf,
    rewardsOf,
    type Span,
    stepShare,
    TRACKS,
    type TrackId,
} from "../src";

const TODAY = "2026-12-22";
let made = 0;

function run(from: number, to: number, over: Partial<Run> = {}): Run {
    const spans: Span[] = [[from, to]];
    made++;

    return {
        id: `run-${made}`,
        mode: "ranked",
        day: TODAY,
        at: made * 1000,
        from,
        to,
        ms: null,
        slips: [],
        splits: [],
        goal: null,
        earned: spans,
        clean: spans,
        aided: [],
        bonus: [],
        learned: [],
        checkpoints: [],
        xp: 0,
        coins: 0,
        ...over,
    };
}

const all = (runs: readonly Run[], entries: readonly Entry[] = []): readonly Achievement[] =>
    overview(runs, TODAY, entries).achievements;

function find(id: TrackId, achievements: readonly Achievement[]): Achievement {
    const found = achievements.find((one) => one.id === id);

    if (!found) {
        throw new Error(`no ${id}`);
    }

    return found;
}

const nowOf = (id: TrackId, runs: readonly Run[]): number | null => find(id, all(runs)).now;

describe("what counts", () => {
    test("nothing yet for a new player", () => {
        for (const achievement of all([])) {
            expect(achievement.now ?? 0).toBe(0);
            expect(claimable(achievement)).toEqual([]);
            expect(stepShare(achievement)).toBe(0);
        }
    });

    test("digits typed from memory in every mode, but not those that were peeked at", () => {
        const runs = [
            run(1, 60),
            run(1, 20, { mode: "learn", earned: [[1, 10]], aided: [[11, 20]] }),
            run(1, 30, { mode: "practice" }),
        ];

        expect(nowOf("digits", runs)).toBe(100);
    });

    test("the most digits in one day, not over days", () => {
        const runs = [run(1, 60), run(1, 50), run(1, 90, { day: "2026-12-20" })];

        expect(nowOf("day", runs)).toBe(110);
    });

    test("the longest run counts both modes from digit 1, and No Mercy only its own", () => {
        const runs = [run(1, 120), run(1, 180, { mode: "mercy" }), run(1, 900, { mode: "practice" })];

        expect(nowOf("run", runs)).toBe(180);
        expect(nowOf("mercy", runs)).toBe(180);
        expect(nowOf("mercy", [run(1, 120)])).toBe(0);
    });

    test("a row ends at a slip, and the same digits twice are no longer row", () => {
        const slipped = run(1, 100, {
            slips: [41],
            clean: [
                [1, 40],
                [42, 100],
            ],
        });
        const twice = run(1, 30, {
            clean: [
                [1, 30],
                [1, 30],
            ],
        });

        expect(nowOf("row", [slipped, twice])).toBe(59);
    });

    test("the fastest hundred is reached from above", () => {
        const speed = (ms: number) => find("speed", all([run(1, 100, { splits: [ms] })]));

        expect(nowOf("speed", [run(1, 100)])).toBeNull();
        expect(claimable(speed(60_001))).toEqual([]);
        expect(claimable(speed(45_000)).map(({ at }) => at)).toEqual([60_000, 45_000]);
        expect(nextStep(speed(45_000))?.at).toBe(35_000);
        expect(stepShare(speed(70_000))).toBeCloseTo(6 / 7);
    });

    test("only finished reviews of a chunk that was due, once each time", () => {
        const taught = run(1, 100, { mode: "pass", day: "2026-12-10", learned: [1] });
        const review = (day: string, over: Partial<Run> = {}) =>
            run(1, 100, { mode: "review", day, ...over });

        expect(recallOf([taught, review("2026-12-10")]).reviews).toBe(0);
        expect(recallOf([taught, review("2026-12-11")]).reviews).toBe(1);
        expect(recallOf([taught, review("2026-12-11"), review("2026-12-11")]).reviews).toBe(1);
        expect(recallOf([taught, review("2026-12-11", { earned: [[1, 60]] })]).reviews).toBe(0);
        expect(recallOf([taught, { ...review("2026-12-11"), mode: "practice" }]).reviews).toBe(0);
    });

    test("a chunk is still there after a month without any digit of it, each one once", () => {
        const taught = run(1, 200, { mode: "place", day: "2026-09-01", learned: [1, 2] });
        const again = (day: string, over: Partial<Run> = {}) =>
            run(1, 100, { mode: "practice", day, ...over });
        const slip: Partial<Run> = {
            slips: [50],
            clean: [
                [1, 49],
                [51, 100],
            ],
        };

        expect(nowOf("kept", [taught, again("2026-09-30")])).toBe(0);
        expect(nowOf("kept", [taught, again("2026-10-01")])).toBe(1);
        expect(nowOf("kept", [taught, again("2026-10-01"), again("2026-11-01")])).toBe(1);
        expect(nowOf("kept", [taught, again("2026-10-01", slip), again("2026-10-02")])).toBe(0);
        expect(
            nowOf("kept", [
                taught,
                run(40, 49, { mode: "sequence", day: "2026-09-20" }),
                again("2026-10-01"),
            ]),
        ).toBe(0);
        expect(nowOf("kept", [taught, run(1, 200, { day: "2026-10-01" })])).toBe(2);
        expect(nowOf("kept", [again("2026-09-01"), again("2026-10-20")])).toBe(0);
    });

    test("each place in Sequences once, and only when it was right the first time", () => {
        const round = (clean: Span[]) => run(11, 60, { mode: "sequence", clean });

        expect(
            nowOf("places", [
                round([
                    [11, 20],
                    [31, 40],
                ]),
                round([
                    [31, 40],
                    [51, 57],
                ]),
            ]),
        ).toBe(2);
        expect(nowOf("places", [run(11, 20)])).toBe(0);
    });

    test("whole stretches of a thousand without a mistake, each once", () => {
        expect(nowOf("thousands", [run(1, 999)])).toBe(0);
        expect(nowOf("thousands", [run(1, 1000), run(1, 1700)])).toBe(1);
        expect(nowOf("thousands", [run(2, 2999, { mode: "practice" })])).toBe(1);
        expect(nowOf("thousands", [run(1, 1000), run(1001, 3000, { mode: "practice" })])).toBe(3);
    });
});

describe("claiming", () => {
    test("pays every step that was reached, once", () => {
        const runs = [run(1, 520)];
        const before = overview(runs, TODAY);
        const entries = rewardsOf(find("run", before.achievements));
        const after = overview(runs, TODAY, entries);

        expect(entries.map(({ id }) => id)).toEqual(["feat:run:100", "feat:run:250", "feat:run:500"]);
        expect(after.coins - before.coins).toBe(75);
        expect(after.chests).toEqual([{ id: "feat:run:500", tier: "silver" }]);
        expect(rewardsOf(find("run", after.achievements))).toEqual([]);
        expect(nextStep(find("run", after.achievements))?.at).toBe(1000);
    });

    test("something to wear is the player's as soon as it is reached, claimed or not", () => {
        const runs = [run(1, 5000)];
        const entries = rewardsOf(find("run", all(runs)));

        expect(overview(runs, TODAY).owned.has("crown")).toBe(true);
        expect(entries.at(-1)?.items).toEqual(["wear:crown"]);
        expect(overview([], TODAY, entries).owned.has("crown")).toBe(true);
    });

    test("nothing is left when every step is reached", () => {
        const [top] = achievementsOf([], ledgerOf([]), { learned: 1000, reviews: 0, kept: 0 }).filter(
            ({ id }) => id === "chunks",
        );

        expect(top && nextStep(top)).toBeNull();
        expect(top && stepShare(top)).toBe(1);
        expect(claimedChests(ledgerOf(top ? rewardsOf(top) : [])).map(({ tier }) => tier)).toEqual([
            "silver",
            "gold",
            "prism",
            "prism",
            "prism",
            "crown",
        ]);
    });
});

test("steps only get harder, and each pays something", () => {
    for (const track of TRACKS) {
        const targets = track.steps.map(({ at }) => at as number);
        const order = [...targets].sort((a, b) => (track.id === "speed" ? b - a : a - b));

        expect(targets).toEqual(order);
        expect(new Set(targets).size).toBe(targets.length);
        expect(track.steps.every((step) => "coins" in step || "chest" in step || "item" in step)).toBe(true);
    }
});

test("what they give to wear asks for the same as in the wardrobe", () => {
    expect(itemOf("grad").from).toEqual({ kind: "chunks", count: 10 });
    expect(itemOf("crown").from).toEqual({ kind: "run", digits: 5000 });
});
