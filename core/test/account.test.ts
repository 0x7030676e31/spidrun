import { describe, expect, test } from "vitest";

import {
    createPiDigits,
    endSession,
    finishSession,
    goalOn,
    levelAt,
    levelCost,
    type Mode,
    overview,
    paid,
    practiceSetup,
    press,
    type Run,
    rankedSetup,
    type SessionSetup,
    startSession,
    xpToReach,
} from "../src";

const run = (day: string, to: number, over: Partial<Run> = {}): Run => ({
    id: `${day}:${to}:${over.mode ?? "ranked"}`,
    mode: "ranked",
    day,
    at: Date.parse(`${day}T12:00:00Z`),
    from: 1,
    to,
    ms: to * 400,
    slips: [],
    splits: [],
    goal: 10,
    xp: 0,
    coins: 0,
    earned: [[1, to]],
    clean: [],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [],
    ...over,
});

describe("levels", () => {
    test("the cost and the way to level 1000", () => {
        expect([levelCost(1), levelCost(2), levelCost(42)]).toEqual([400, 450, 2450]);
        expect(xpToReach(1000)).toBe(25_324_650);
    });

    test.each([
        [0, 1, 0],
        [399, 1, 399],
        [400, 2, 0],
        [849, 2, 449],
        [850, 3, 0],
        [25_324_649, 999, 50_299],
        [25_324_650, 1000, 0],
    ])("%i XP is level %i with %i into it", (xp, level, into) => {
        expect(levelAt(xp)).toMatchObject({ level, into });
    });
});

describe("what digits pay, in hundredths", () => {
    test.each<[Mode, number]>([
        ["learn", 100],
        ["practice", 100],
        ["review", 120],
        ["sequence", 120],
        ["ranked", 125],
        ["mercy", 150],
    ])("%s", (mode, xp) => {
        expect(paid(mode, 1)).toBe(xp);
    });

    test("cutting a session in pieces pays the same", () => {
        const pieces = Array.from({ length: 7 }, () => paid("ranked", 13)).reduce((a, b) => a + b);

        expect(pieces).toBe(paid("ranked", 91));
    });
});

describe("the day's goal", () => {
    test("it is half the best run, rounded up, and at least 10", () => {
        expect(goalOn([], "2026-12-22")).toBe(10);
        expect(goalOn([run("2026-12-21", 15)], "2026-12-22")).toBe(10);
        expect(goalOn([run("2026-12-21", 1843)], "2026-12-22")).toBe(922);
    });

    test("today's record only counts tomorrow", () => {
        const runs = [run("2026-12-21", 100), run("2026-12-22", 900)];

        expect(goalOn(runs, "2026-12-22")).toBe(50);
        expect(goalOn(runs, "2026-12-23")).toBe(450);
    });

    test("it looks at the last 30 days with a run, so a break doesn't reset it", () => {
        expect(goalOn([run("2025-01-01", 800)], "2026-12-22")).toBe(400);

        const month = Array.from({ length: 30 }, (_, i) =>
            run(`2026-11-${String(i + 1).padStart(2, "0")}`, 100),
        );
        expect(goalOn([run("2026-10-01", 800), ...month], "2026-12-22")).toBe(50);
    });

    test("No Mercy counts and practice doesn't", () => {
        const runs = [
            run("2026-12-20", 300, { mode: "mercy" }),
            run("2026-12-21", 9000, { mode: "practice" }),
        ];

        expect(goalOn(runs, "2026-12-22")).toBe(150);
    });
});

describe("the overview", () => {
    test("a new player", () => {
        const { quests, achievements: _, ...rest } = overview([], "2026-12-22");

        expect(quests).toMatchObject({ today: [{ now: 0 }, { now: 0 }, { now: 0 }], earlier: [] });
        expect(rest).toEqual({
            boosterOffer: { price: 150, left: 3 },
            achieved: { learned: 0, best: 0, days: 0, level: 1, rank: 0 },
            medals: [],
            chests: [],
            boosters: { held: [], left: { xp: 0, coin: 0 } },
            owned: new Set(["band-green", "keys-slate"]),
            freezes: 0,
            longest: 0,
            days: new Set(),
            ended: null,
            forgiven: new Set(),
            level: { level: 1, into: 0, needs: 400 },
            coins: 0,
            learning: { learned: 0, checkpoints: 0, clean: [], furthest: 0 },
            recall: { chunks: [], weak: [], reviews: 0, reviewed: null, kept: 0 },
            fresh: true,
            best: { ranked: 0, mercy: 0 },
            stops: [],
            recent: { ranked: [], mercy: [] },
            today: {
                day: "2026-12-22",
                goal: 10,
                best: 0,
                digits: 0,
                reached: false,
                lesson: false,
                done: false,
            },
            streak: 0,
        });
    });

    test("modes keep their own best", () => {
        const { best } = overview(
            [run("2026-12-20", 300, { mode: "mercy" }), run("2026-12-21", 200)],
            "2026-12-22",
        );

        expect(best).toEqual({ ranked: 200, mercy: 300 });
    });

    test("the streak counts days whose goal one run reached, and waits for today", () => {
        const runs = [run("2026-12-18", 20), run("2026-12-20", 20), run("2026-12-21", 20)];

        expect(overview(runs, "2026-12-22")).toMatchObject({ streak: 2, today: { done: false } });
        expect(overview([...runs, run("2026-12-22", 20)], "2026-12-22")).toMatchObject({
            streak: 3,
            today: { done: true },
        });
        expect(overview(runs, "2026-12-23").streak).toBe(0);
    });

    test("several short runs don't add up to the goal", () => {
        const runs = [run("2026-12-22", 6), run("2026-12-22", 7, { id: "again" })];

        expect(overview(runs, "2026-12-22")).toMatchObject({ streak: 0, today: { best: 7, done: false } });
    });

    test("a run is judged by the goal it was played for, whatever arrives later", () => {
        const played = run("2026-12-22", 60, { goal: 50 });
        const late = run("2026-12-21", 5000, { goal: 50 });

        expect(overview([played, late], "2026-12-22").streak).toBe(2);
    });

    test("the order runs arrive in makes no difference", () => {
        const runs = [
            run("2026-12-20", 40),
            run("2026-12-21", 400),
            run("2026-12-22", 90, { mode: "mercy" }),
        ];

        expect(overview([...runs].reverse(), "2026-12-22")).toEqual(overview(runs, "2026-12-22"));
    });
});

describe("finishing", () => {
    const pi = createPiDigits("1".repeat(1000));
    const typed = (setup: Omit<SessionSetup, "id">, n: number) => {
        let s = startSession({ id: `s-${setup.mode}-${n}`, ...setup });

        for (let i = 0; i < n; i++) {
            s = press(s, pi, 1, 1000 + i * 100).session;
        }

        return endSession(s, 1000 + n * 100);
    };
    const nothing = { runs: [] };
    const when = { day: "2026-12-22", at: 1_766_400_000_000 };

    test("it gives the run to save and the account before and after", () => {
        const done = finishSession(nothing, typed(rankedSetup(), 400), when);

        expect(done?.run).toMatchObject({
            mode: "ranked",
            from: 1,
            to: 400,
            ms: 39_900,
            goal: 10,
            xp: 50_000,
            coins: 2000,
        });
        expect(done?.before).toEqual(overview([], when.day));
        expect(done?.after).toEqual(overview(done ? [done.run] : [], when.day));
        expect(done?.after).toMatchObject({
            level: { level: 2, into: 100 },
            coins: 40,
            best: { ranked: 400 },
            streak: 1,
        });
    });

    test("finishing the same session again saves nothing twice", () => {
        const session = typed(rankedSetup(), 50);
        const first = finishSession(nothing, session, when);
        const again = finishSession({ runs: first ? [first.run] : [] }, session, when);

        expect(again).toBeNull();
    });

    test("nothing typed is nothing to save", () => {
        expect(
            finishSession(nothing, endSession(startSession({ id: "e", ...rankedSetup() }), 5), when),
        ).toBeNull();
    });

    test("a session still going can't be finished", () => {
        expect(() => finishSession(nothing, startSession({ id: "e", ...rankedSetup() }), when)).toThrow();
    });

    test("practice has no goal and sets no record", () => {
        const done = finishSession(nothing, typed(practiceSetup(2, []), 80), when);

        expect(done?.run).toMatchObject({ from: 101, to: 180, goal: null });
        expect(done?.after).toMatchObject({ best: { ranked: 0, mercy: 0 }, streak: 0, today: { best: 0 } });
    });
});
