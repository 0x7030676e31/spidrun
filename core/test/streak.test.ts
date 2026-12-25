import { describe, expect, test } from "vitest";

import {
    addDays,
    type DayKey,
    type Entry,
    freezeBuy,
    freezeItem,
    freezePrice,
    headbandFor,
    ledgerOf,
    overview,
    type Run,
    streakChests,
    streakCoins,
    streakOf,
    streakStep,
    streakStepAfter,
} from "../src";

const TODAY = "2026-12-23";
const ago = (days: number): DayKey => addDays(TODAY, -days);
/** Every day from one to another, both counted back from today. */
const days = (from: number, to: number): DayKey[] =>
    Array.from({ length: from - to + 1 }, (_, i) => ago(from - i));
const streak = (done: readonly DayKey[], got: readonly DayKey[] = []) => streakOf(new Set(done), got, TODAY);

const run = (day: DayKey): Run => ({
    id: day,
    mode: "ranked",
    day,
    at: Date.parse(day),
    from: 1,
    to: 20,
    ms: 9000,
    slips: [],
    splits: [],
    goal: 10,
    xp: 0,
    coins: 0,
    earned: [[1, 20]],
    clean: [],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [],
});
const freezes = (id: string, ...got: DayKey[]): Entry => ({
    id,
    kind: "claim",
    coins: 0,
    items: got.map(freezeItem),
});

describe("the streak", () => {
    test("it waits for today, and a day without a run ends it", () => {
        expect(streak(days(3, 1))).toMatchObject({ days: 3, longest: 3 });
        expect(streak(days(3, 0))).toMatchObject({ days: 4, longest: 4 });
        expect(streak(days(6, 2))).toMatchObject({ days: 0, longest: 5 });
        expect(streak([])).toEqual({
            days: 0,
            longest: 0,
            ended: null,
            forgiven: new Set(),
            freezes: 0,
        });
    });

    test("the one that ended is known until a new one begins", () => {
        expect(streak([...days(20, 11), ...days(6, 4)]).ended).toEqual({ days: 3, day: ago(3) });
        expect(streak([...days(20, 11), ago(0)]).ended).toBeNull();
        expect(streak(days(6, 1)).ended).toBeNull();
    });

    test("a freeze puts off its end", () => {
        expect(streak(days(6, 4), [ago(9)]).ended).toEqual({ days: 3, day: ago(2) });
        expect(streak(days(6, 2), [ago(9)]).ended).toBeNull();
    });

    test("days that aren't here yet on this device wait for their turn", () => {
        expect(streak([ago(1), addDays(TODAY, 1)])).toMatchObject({ days: 1, longest: 1 });
    });
});

describe("freezes", () => {
    test("one is used for a missed day, which keeps the streak but adds nothing to it", () => {
        expect(streak([...days(5, 3), ago(1)], [ago(9), ago(9)])).toEqual({
            days: 4,
            longest: 4,
            ended: null,
            forgiven: new Set([ago(2)]),
            freezes: 1,
        });
    });

    test("yesterday is forgiven too, and today isn't missed yet", () => {
        expect(streak(days(4, 2), [ago(9)])).toEqual({
            days: 3,
            longest: 3,
            ended: null,
            forgiven: new Set([ago(1)]),
            freezes: 0,
        });
    });

    test("each missed day takes one, until there are none", () => {
        expect(streak(days(6, 5), [ago(9), ago(9)])).toEqual({
            days: 0,
            longest: 2,
            ended: { days: 2, day: ago(2) },
            forgiven: new Set([ago(4), ago(3)]),
            freezes: 0,
        });
    });

    test("one that came after a day can't forgive it", () => {
        expect(streak(days(4, 2), [TODAY])).toMatchObject({ days: 0, freezes: 1 });
        expect(streak(days(4, 2), [ago(1)])).toMatchObject({ days: 3, freezes: 0 });
    });

    test("without a streak nothing is used", () => {
        expect(streak([ago(1)], [ago(40)])).toMatchObject({ freezes: 1 });
        expect(streak([], [ago(40)])).toMatchObject({ freezes: 1, forgiven: new Set() });
    });

    test("a run from another device that arrives late gives its freeze back", () => {
        const before = streak([...days(5, 3), ago(1)], [ago(9)]);
        const after = streak([...days(5, 3), ago(2), ago(1)], [ago(9)]);

        expect(before).toMatchObject({ days: 4, freezes: 0 });
        expect(after).toEqual({ days: 5, longest: 5, ended: null, forgiven: new Set(), freezes: 1 });
    });

    test("the seventh and the thirtieth day bring one, once ever", () => {
        expect(streak(days(6, 0))).toMatchObject({ freezes: 1 });
        expect(streak(days(29, 0))).toMatchObject({ days: 30, freezes: 2 });
        // Used on the way, and the second seven days bring nothing.
        expect(streak([...days(30, 24), ...days(20, 14)])).toMatchObject({
            longest: 7,
            forgiven: new Set([ago(23)]),
            freezes: 0,
        });
    });

    test("the one of the seventh day forgives the eighth", () => {
        expect(streak(days(8, 2))).toMatchObject({ days: 7, forgiven: new Set([ago(1)]), freezes: 0 });
    });

    test("the next one costs more the more there are, up to three", () => {
        expect([0, 1, 2, 3, 7].map(freezePrice)).toEqual([100, 200, 300, null, null]);
    });

    test("buying names them one after another, so two devices can't both have the same one", () => {
        const first = freezeBuy(ledgerOf([]), 0, TODAY);
        const second = freezeBuy(ledgerOf(first ? [first] : []), 1, TODAY);

        expect(first).toEqual({ id: "buy:freeze:1", kind: "buy", coins: -100, items: [freezeItem(TODAY)] });
        expect(second).toMatchObject({ id: "buy:freeze:2", coins: -200 });
        expect(freezeBuy(ledgerOf([]), 3, TODAY)).toBeNull();
    });
});

describe("what a streak brings", () => {
    test("the days that pay, and nothing on the others", () => {
        expect(streakStep(7)).toEqual({ days: 7, coins: 0, chests: [], freezes: 1 });
        expect(streakStep(30)).toEqual({ days: 30, coins: 100, chests: ["gold"], freezes: 1 });
        expect(streakStep(100)).toEqual({ days: 100, coins: 500, chests: ["prism"], freezes: 0 });
        expect(streakStep(365)).toEqual({ days: 365, coins: 1000, chests: ["crown"], freezes: 0 });
        expect(streakStep(1000)).toEqual({ days: 1000, coins: 2000, chests: ["crown"], freezes: 0 });
        expect(streakStep(1100)).toEqual({ days: 1100, coins: 250, chests: ["prism"], freezes: 0 });
        expect([0, 1, 14, 50, 101, 366].map(streakStep)).toEqual(Array(6).fill(null));
    });

    test("a headband at each new color of the flame", () => {
        expect([7, 30, 100, 365, 1000].map(headbandFor)).toEqual([
            "band-red-hot",
            "band-pink",
            "band-violet",
            "band-blue",
            "band-rainbow",
        ]);
        expect([1, 200].map(headbandFor)).toEqual([null, null]);
    });

    test("the next one", () => {
        expect([0, 7, 30, 100, 299, 300, 365, 400].map((n) => streakStepAfter(n).days)).toEqual([
            7, 30, 100, 200, 300, 365, 400, 500,
        ]);
    });

    test("all of it so far", () => {
        expect([6, 30, 100, 299, 400].map(streakCoins)).toEqual([0, 100, 600, 850, 2350]);
        expect(streakChests(200)).toEqual([
            { id: "streak:30", tier: "gold" },
            { id: "streak:100", tier: "prism" },
            { id: "streak:200", tier: "prism" },
        ]);
    });
});

describe("the overview", () => {
    test("rewards come by themselves and stay when the streak ends", () => {
        const long = days(40, 11).map(run);
        const before = overview(long, ago(11));
        const after = overview(long, TODAY);

        expect(before).toMatchObject({ streak: 30, longest: 30, freezes: 2, coins: 100 });
        expect(before.chests).toEqual([{ id: "streak:30", tier: "gold" }]);
        expect(after).toMatchObject({ streak: 0, longest: 30, freezes: 0, coins: 100 });
        expect(after.chests).toEqual(before.chests);
        expect([...after.owned]).toContain("band-pink");
    });

    test("bought and found ones count the same", () => {
        const entries = [freezes("open:a", ago(5)), freezes("buy:freeze:1", ago(5))];

        expect(overview([run(ago(3)), run(ago(1))], TODAY, entries)).toMatchObject({
            streak: 2,
            longest: 2,
            forgiven: new Set([ago(2)]),
            freezes: 1,
        });
    });
});

describe("what counts for a day", () => {
    const short: Run = { ...run(TODAY), to: 5 };
    const of = (one: Run) => overview([one], TODAY).today;

    test("the goal alone, or a lesson alone", () => {
        expect(of(run(TODAY))).toMatchObject({ reached: true, lesson: false, done: true });
        expect(of({ ...short, mode: "learn", goal: null, bonus: [[1, 25]] })).toMatchObject({
            reached: false,
            lesson: true,
            done: true,
        });
        expect(of({ ...short, mode: "pass", goal: null, learned: [1] }).lesson).toBe(true);
        expect(of({ ...short, mode: "checkpoint", goal: null, checkpoints: [0] }).lesson).toBe(true);
    });

    test("a section done before, practice and a run that is too short don't", () => {
        expect(of(short).done).toBe(false);
        expect(of({ ...short, mode: "learn", goal: null }).done).toBe(false);
        expect(of({ ...run(TODAY), mode: "practice", goal: null, to: 100 }).done).toBe(false);
    });
});
