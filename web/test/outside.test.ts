import { type DayKey, NO_PREFS, overview, type Run } from "@spidrun/core";
import { describe, expect, test } from "vitest";

import { PLAYERS } from "../src/dev/players";
import { exampleFeed, feedOf } from "../src/outside/feed";
import { usualTime } from "../src/outside/reminders";

const TODAY: DayKey = "2026-12-23";
const NOW = new Date(`${TODAY}T16:00:00`).getTime();
const OFF = { daily: null, streak: false };

function feedFor(player: keyof typeof PLAYERS) {
    const runs = PLAYERS[player].runs(TODAY, NOW);
    const known = { runs, entries: [], plans: {}, prefs: NO_PREFS.prefs, overview: overview(runs, TODAY) };

    return feedOf(known, "system", OFF);
}

describe("what the phone is told", () => {
    test("a new player has a first lesson and nothing made up", () => {
        const feed = feedFor("new");

        expect(feed.isNew).toBe(true);
        expect(feed.goal.best).toBe(0);
        expect(feed.days.every(({ streak, marks }) => streak === 0 && Object.keys(marks).length === 0)).toBe(
            true,
        );
        expect(feed.shortcuts).toEqual([{ id: "lesson", name: "First lesson", route: "lesson" }]);
    });

    test("the example is somebody's three months", () => {
        const { days, goal } = exampleFeed("dark", TODAY, NOW);

        expect(days[0]?.day).toBe(TODAY);
        expect(days[0]?.done).toBe(true);
        expect(days[0]?.streak).toBe(12);
        expect(days[0]?.marks["2026-12-21"]).toBe("frozen");
        expect(Object.keys(days[0]?.marks ?? {}).filter((day) => day > "2026-12-10")).toHaveLength(13);
        expect(goal.best).toBeGreaterThan(100);
        expect(goal.best).toBeLessThan(goal.at);
        expect(days[0]?.charts.distance[30].points.filter((one) => one === null).length).toBeGreaterThan(0);
    });
});

describe("when to remind", () => {
    const at = (day: number, time: string): Run =>
        ({ day: `2026-12-${day}`, at: new Date(`2026-12-${day}T${time}:00`).getTime() }) as Run;

    test("it is when the player mostly begins, to the half hour before", () => {
        const runs = [at(10, "19:50"), at(10, "23:00"), at(11, "08:00"), at(12, "20:10"), at(13, "19:40")];

        expect(usualTime(runs)).toBe("19:30");
    });

    test("it is never at night unless the player picks that", () => {
        expect(usualTime([at(10, "03:10"), at(11, "04:00"), at(12, "03:50")])).toBe("08:00");
        expect(usualTime([at(10, "23:10"), at(11, "23:00"), at(12, "22:50")])).toBe("21:00");
    });

    test("a few days say nothing about it", () => {
        expect(usualTime([at(10, "07:00")])).toBe("18:00");
    });
});
