import { describe, expect, test } from "vitest";

import { computeStreak, doneThreshold, summarizeDay } from "../src/days/days";
import { xpOfRun } from "../src/progression/level";
import type { RunRecord } from "../src/run/types";
import { defaultProfile, type Profile } from "../src/settings/profile";
import { historySeries, STATS_METRICS, weekStart } from "../src/stats/history";
import { addDays, type DayKey } from "../src/util/day";
import { statsRangeFor, WIDGET_DAYS, type WidgetInput, widgetSnapshot } from "../src/widgets/snapshot";
import { WIDGET_SAMPLE, WIDGET_SAMPLE_NOW } from "./fixtures/widgetSample";

const TODAY = "2026-12-13";
const NOW = new Date(2026, 11, 13, 15);

function run(overrides: Partial<RunRecord>): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 100,
        digits: 100,
        livesLeft: 0,
        durationMs: 25_000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 50,
        challengePassed: null,
        localDay: TODAY,
        createdAt: 0,
        ...overrides,
    };
}

function input(runs: RunRecord[], profile: Profile = defaultProfile(), referenceBest = 100): WidgetInput {
    const byDay = new Map<DayKey, RunRecord[]>();

    for (const r of runs) {
        byDay.set(r.localDay, [...(byDay.get(r.localDay) ?? []), r]);
    }

    const summaries = new Map([...byDay].map(([day, dayRuns]) => [day, summarizeDay(day, dayRuns)]));

    return { runs, summaries, profile, referenceBest, today: TODAY };
}

describe("widgetSnapshot", () => {
    test("covers seven days from today", () => {
        const snapshot = widgetSnapshot(input([run({})]), NOW);

        expect(snapshot.days.map((d) => d.day)).toEqual(
            Array.from({ length: WIDGET_DAYS }, (_, i) => addDays(TODAY, i)),
        );
    });

    test("keeps the streak but resets done the day after a done day", () => {
        const snapshot = widgetSnapshot(
            input([run({ localDay: "2026-12-12", createdAt: 1 }), run({ createdAt: 2 })]),
            NOW,
        );

        expect(snapshot.days[0]).toMatchObject({ done: true, streak: { current: 2 } });
        expect(snapshot.days[1]).toMatchObject({
            done: false,
            streak: { current: 2 },
            bestToday: null,
            xpToday: 0,
        });
    });

    test("spends a freeze on a missed future day as computeStreak does", () => {
        const profile: Profile = {
            ...defaultProfile(),
            purchases: [{ day: "2026-12-12", item: "freeze", price: 0 }],
        };
        const data = input([run({ localDay: "2026-12-12", createdAt: 1 })], profile);
        const snapshot = widgetSnapshot(data, NOW);
        const later = addDays(TODAY, 2);
        const expected = computeStreak([...data.summaries.values()], later, ["2026-12-12"]);
        const entry = snapshot.days[2];

        expect(entry?.streak).toEqual({
            current: expected.current,
            longest: expected.longest,
            freezes: expected.freezes,
        });
        expect(entry?.frozenToday).toBe(expected.frozenDays.includes(later));

        const cellToday = entry?.calendar.flat().find((c) => c?.day === TODAY);
        expect(cellToday?.state).toBe(expected.frozenDays.includes(TODAY) ? "frozen" : "empty");
    });

    test("flags a new record only when done and at the longest streak above one", () => {
        const days = ["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", TODAY];
        const done = widgetSnapshot(input(days.map((d, i) => run({ localDay: d, createdAt: i }))), NOW);
        const single = widgetSnapshot(input([run({})]), NOW);
        const undone = widgetSnapshot(
            input(days.slice(0, 4).map((d, i) => run({ localDay: d, createdAt: i }))),
            NOW,
        );

        expect(done.days[0]?.newRecord).toBe(true);
        expect(single.days[0]?.newRecord).toBe(false);
        expect(undone.days[0]?.newRecord).toBe(false);
    });

    test("carries today's best, target and XP", () => {
        const runs = [
            run({ digits: 80, createdAt: 1 }),
            run({ digits: 142, createdAt: 2 }),
            run({ mode: "practice", digits: 30, createdAt: 3 }),
        ];
        const snapshot = widgetSnapshot(input(runs, defaultProfile(), 240), NOW);

        expect(snapshot.days[0]?.bestToday).toBe(142);
        expect(snapshot.days[0]?.target).toBe(doneThreshold(240));
        expect(snapshot.days[0]?.xpToday).toBe(runs.reduce((sum, r) => sum + xpOfRun(r), 0));
    });

    test("history holds the last 60 days for every measure", () => {
        const runs = [run({ localDay: "2026-11-01", createdAt: 1 }), run({ createdAt: 2 })];
        const snapshot = widgetSnapshot(input(runs), NOW);

        for (const metric of STATS_METRICS) {
            const days = Object.keys(snapshot.history[metric]).sort();
            const expected = historySeries(runs, metric, 90, TODAY).slice(-60);

            expect(days).toHaveLength(60);
            expect(days.at(-1)).toBe(TODAY);
            expect(days.map((d) => snapshot.history[metric][d])).toEqual(expected.map((p) => p.value));
        }
    });

    test("the week is Monday to Sunday of each entry's day", () => {
        const snapshot = widgetSnapshot(input([run({})]), NOW);
        const week = snapshot.days[0]?.week ?? [];

        expect(week).toHaveLength(7);
        expect(week[0]?.day).toBe(weekStart(TODAY));
    });

    test("uses the rollover hour in force today", () => {
        const profile = { ...defaultProfile(), rollover: [{ effectiveFrom: "2026-01-01", hour: 3 }] };
        const snapshot = widgetSnapshot(input([run({})], profile), NOW);

        expect(snapshot.rollover).toBe(3);
    });

    test("carries a rollover change dated tomorrow, for the nights before the app opens again", () => {
        const tomorrow = addDays(TODAY, 1);
        const profile: Profile = { ...defaultProfile(), rollover: [{ effectiveFrom: tomorrow, hour: 3 }] };
        const snapshot = widgetSnapshot(input([run({})], profile), NOW);

        expect(snapshot.rollovers[TODAY]).toBe(0);
        expect(snapshot.rollovers[tomorrow]).toBe(3);
        // One calendar day past the last entry, whose small hours still belong to it.
        expect(Object.keys(snapshot.rollovers)).toHaveLength(WIDGET_DAYS + 1);
    });

    test("statsRangeFor picks the smallest Stats range that covers", () => {
        expect([7, 14, 30, 60].map((r) => statsRangeFor(r as 7 | 14 | 30 | 60))).toEqual([7, 30, 30, 90]);
    });

    test("the preview sample shows a thirteen-day streak", () => {
        expect(widgetSnapshot(WIDGET_SAMPLE, WIDGET_SAMPLE_NOW).days[0]?.streak.current).toBe(13);
    });
});
