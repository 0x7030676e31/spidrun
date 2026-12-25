import { describe, expect, test } from "vitest";

import { DAYS_AHEAD, daysAhead, type Entry, type Mode, type Run } from "../src";

let made = 0;

const run = (day: string, mode: Mode, to: number, over: Partial<Run> = {}): Run => ({
    id: `r${made++}`,
    mode,
    day,
    at: Date.parse(`${day}T12:00:00Z`) + made,
    from: 1,
    to,
    ms: to * 500,
    slips: [],
    splits: [],
    goal: mode === "ranked" ? 10 : null,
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

const FREEZE: Entry = {
    id: "buy:freeze:1",
    kind: "buy",
    coins: -100,
    items: ["freeze:2026-12-29"],
};

describe("the days ahead", () => {
    test("a streak that isn't kept up is gone the day after", () => {
        const [today, tomorrow, after] = daysAhead([run("2026-12-30", "ranked", 40)], [], "2026-12-30");

        expect(today).toMatchObject({ day: "2026-12-30", streak: 1, done: true, goal: 10 });
        expect(tomorrow).toMatchObject({ day: "2026-12-31", streak: 1, done: false, goal: 20 });
        expect(after).toMatchObject({ day: "2027-01-01", streak: 0, done: false });
    });

    test("a freeze is used up on its day and marks it", () => {
        const ahead = daysAhead([run("2026-12-30", "ranked", 40)], [FREEZE], "2026-12-30");

        expect(ahead.map(({ streak }) => streak).slice(0, 4)).toEqual([1, 1, 1, 0]);
        expect(ahead.map(({ freezes }) => freezes).slice(0, 3)).toEqual([1, 1, 0]);
        expect(ahead[2]?.marks).toEqual({ "2026-12-30": "done", "2026-12-31": "frozen" });
    });

    test("the marks are those of the month and of the week", () => {
        const runs = [
            run("2026-11-30", "ranked", 40),
            run("2026-11-20", "ranked", 40),
            run("2026-12-01", "ranked", 4),
        ];

        expect(daysAhead(runs, [], "2026-12-02")[0]?.marks).toEqual({
            "2026-11-30": "done",
            "2026-12-01": "played",
        });
    });

    test("charts move on with the days", () => {
        const ahead = daysAhead(
            [run("2026-08-01", "ranked", 4), run("2026-12-30", "ranked", 40)],
            [],
            "2026-12-30",
        );
        const week = ahead.map(({ charts }) => charts.distance[7]);

        expect(ahead).toHaveLength(DAYS_AHEAD);
        expect(week[0]).toEqual({
            points: [null, null, null, null, null, null, 40],
            all: 40,
            from: "2026-12-24",
        });
        expect(week[1]?.points.at(-2)).toBe(40);
        expect(week[7]).toMatchObject({ all: null });
        expect(ahead[0]?.charts.pace[14].points).toHaveLength(14);
        expect(ahead[0]?.charts.pace[14].all).toBe(2);
        expect(ahead[0]?.charts.digits[90].points).toHaveLength(12);
    });

    test("charts begin with the first day there is, with a week of points at least", () => {
        const { distance } =
            daysAhead([run("2026-12-20", "ranked", 25), run("2026-12-30", "ranked", 40)], [], "2026-12-30")[0]
                ?.charts ?? {};

        expect(distance?.[7]).toMatchObject({ from: "2026-12-24" });
        expect(distance?.[30]).toMatchObject({ from: "2026-12-20", all: 40 });
        expect(distance?.[30].points).toHaveLength(11);
        expect(distance?.[14].points).toHaveLength(11);
        expect(distance?.[365]).toEqual(distance?.[30]);
    });

    test("weeks begin with the week of the first day", () => {
        const { distance } =
            daysAhead([run("2026-11-20", "ranked", 25), run("2026-12-30", "ranked", 40)], [], "2026-12-30")[0]
                ?.charts ?? {};

        expect(distance?.[365]).toMatchObject({
            points: [25, null, null, null, null, 40],
            from: "2026-11-19",
        });
        expect(distance?.[365]).toEqual(distance?.[90]);
    });

    test("a year has a point for each of its weeks", () => {
        const runs = [run("2026-01-05", "ranked", 25), run("2026-12-30", "ranked", 40)];
        const { points, all, from } = daysAhead(runs, [], "2026-12-30")[0]?.charts.digits[365] ?? {};

        expect(from).toBe("2026-01-01");
        expect(points).toHaveLength(52);
        expect([points?.[0], points?.[51], all]).toEqual([25, 40, 65]);
    });
});
