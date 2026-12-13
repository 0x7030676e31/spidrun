import { summarizeDay } from "../../src/days/days";
import type { RunRecord } from "../../src/run/types";
import { defaultProfile } from "../../src/settings/profile";
import { addDays, type DayKey } from "../../src/util/day";
import type { WidgetInput } from "../../src/widgets/snapshot";

/** The day the widget previews show: a 13-day streak, done today, like the mockup. */
const TODAY = "2026-12-13";
export const WIDGET_SAMPLE_NOW = new Date(2026, 11, 13, 15);

// Days back from today with no run: they break older streaks but leave the last 13 days whole.
const SKIPPED = new Set([13, 17, 18, 24, 31, 35]);
const DAYS = 40;

function sampleRuns(): RunRecord[] {
    const runs: RunRecord[] = [];

    for (let back = DAYS - 1; back >= 0; back--) {
        if (SKIPPED.has(back)) {
            continue;
        }

        const day = addDays(TODAY, -back);
        // A slow climb with a wobble, so the history chart has a shape.
        const digits = 90 + (DAYS - back) * 2 + ((back * 37) % 23) - 11;

        runs.push({
            mode: "ranked",
            inputStyle: "classic",
            startDigit: 1,
            endPos: digits,
            digits,
            livesLeft: 1,
            durationMs: digits * 330,
            splits: [],
            mistakes: [],
            chunkTarget: null,
            threshold: 60,
            challengePassed: null,
            localDay: day,
            createdAt: Date.UTC(2026, 10, 3) + (DAYS - back) * 86_400_000,
        });
    }

    return runs;
}

const runs = sampleRuns();
const byDay = new Map<DayKey, RunRecord[]>();

for (const run of runs) {
    byDay.set(run.localDay, [...(byDay.get(run.localDay) ?? []), run]);
}

export const WIDGET_SAMPLE: WidgetInput = {
    runs,
    summaries: new Map([...byDay].map(([day, dayRuns]) => [day, summarizeDay(day, dayRuns)])),
    profile: defaultProfile(),
    referenceBest: 240,
    today: TODAY,
};
