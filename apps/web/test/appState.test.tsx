import { screen } from "@solidjs/testing-library";
import {
    defaultProfile,
    doneThreshold,
    type Profile,
    type RunRecord,
    referenceBest,
    summarizeDay,
} from "@spidrun/core";
import { createRoot, createSignal } from "solid-js";
import { describe, expect, it } from "vitest";

import { createDerivedState, createLoadTracker, type DerivedState, useAppState } from "../src/state/AppState";
import { renderWithAppState } from "./support/testAppState";

function run(overrides: Partial<RunRecord> = {}): RunRecord {
    return {
        mode: "ranked",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 30,
        digits: 30,
        livesLeft: 1,
        durationMs: 20_000,
        splits: [],
        mistakes: [],
        chunkTarget: null,
        threshold: 10,
        challengePassed: null,
        localDay: "2026-12-11",
        createdAt: new Date(2026, 11, 11, 12).getTime(),
        ...overrides,
    };
}

interface Harness {
    state: DerivedState;
    setRuns: (runs: RunRecord[]) => void;
    dispose: () => void;
}

function derive(runs: RunRecord[], profile: Partial<Profile>, now: Date): Harness {
    return createRoot((dispose) => {
        const [runsSignal, setRuns] = createSignal(runs);
        const [profileSignal] = createSignal<Profile>({ ...defaultProfile(), ...profile });
        const state = createDerivedState(runsSignal, profileSignal, () => now);

        return { state, setRuns, dispose };
    });
}

describe("createDerivedState", () => {
    it("counts three consecutive done days as a streak of three", () => {
        const runs = ["2026-12-09", "2026-12-10", "2026-12-11"].map((localDay) => run({ localDay }));
        const { state, dispose } = derive(runs, {}, new Date(2026, 11, 11, 18));

        expect(state.streak().current).toBe(3);
        dispose();
    });

    it("derives the threshold from the reference best and follows a new personal best", () => {
        const first = run({ digits: 30, endPos: 30 });
        const { state, setRuns, dispose } = derive([first], {}, new Date(2026, 11, 11, 18));

        expect(state.threshold()).toBe(doneThreshold(referenceBest([first], null)));
        expect(state.threshold()).toBe(15);

        const pb = run({ digits: 80, endPos: 80, createdAt: first.createdAt + 60_000 });
        setRuns([first, pb]);

        expect(state.threshold()).toBe(40);
        expect(state.pb()).toEqual(pb);
        expect(state.allTimeBest()).toBe(80);
        dispose();
    });

    it("puts the hours before the rollover on the previous day", () => {
        const yesterday = run({ localDay: "2026-12-10", digits: 44, endPos: 44 });
        const { state, dispose } = derive(
            [yesterday],
            { rollover: [{ hour: 2, effectiveFrom: "2026-01-01" }] },
            new Date(2026, 11, 11, 1, 30),
        );

        expect(state.today()).toBe("2026-12-10");
        expect(state.todaySummary()).toEqual(summarizeDay("2026-12-10", [yesterday]));
        expect(state.todaySummary().bestRanked?.digits).toBe(44);
        dispose();
    });

    it("gives an empty summary for a day without runs", () => {
        const { state, dispose } = derive([], {}, new Date(2026, 11, 11, 18));

        expect(state.todaySummary()).toEqual(summarizeDay("2026-12-11", []));
        expect(state.pb()).toBeNull();
        dispose();
    });

    it("folds chunk progress with the breaks from the profile layouts", () => {
        const practice = run({
            mode: "practice",
            livesLeft: null,
            threshold: null,
            endPos: 100,
            digits: 100,
            chunkTarget: 1,
        });
        const { state, dispose } = derive(
            [practice],
            { layouts: { "1": { breaks: [50], sections: [], changedAt: 0 } } },
            new Date(2026, 11, 11, 18),
        );

        const chunk = state.chunks().get(1);
        expect(chunk?.breaks).toEqual([50]);
        expect(chunk?.groups).toHaveLength(2);
        dispose();
    });
});

describe("renderWithAppState", () => {
    function Probe() {
        const state = useAppState();

        return (
            <p>
                {state.profile().goal ?? "no goal"} / {state.threshold()} / {state.pi()?.slice(1, 5)}
            </p>
        );
    }

    it("provides derived state and applies profile patches", async () => {
        const { updateProfile } = renderWithAppState(() => <Probe />, { runs: [run({ digits: 30 })] });

        expect(screen.getByText("no goal / 15 / 14159")).toBeTruthy();

        updateProfile({ goal: 500 });

        expect(await screen.findByText("500 / 15 / 14159")).toBeTruthy();
    });

    it("merges layouts per chunk like Firestore's merge", async () => {
        const first = { breaks: [50], sections: [], changedAt: 1 };
        const second = { breaks: [25, 75], sections: [], changedAt: 2 };

        function Layouts() {
            const state = useAppState();

            return <p>layouts {Object.keys(state.profile().layouts).join(",")}</p>;
        }

        const { updateProfile } = renderWithAppState(() => <Layouts />, {
            profile: { layouts: { "1": first } },
        });

        updateProfile({ layouts: { "2": second } });

        expect(await screen.findByText("layouts 1,2")).toBeTruthy();
    });
});

describe("createLoadTracker", () => {
    it("is loaded only after both the runs and the profile arrive, and resets for a new user", () => {
        createRoot((dispose) => {
            const load = createLoadTracker();

            expect(load.loaded()).toBe(false);

            load.runsArrived();
            expect(load.loaded()).toBe(false);

            load.profileArrived();
            expect(load.loaded()).toBe(true);

            load.reset();
            expect(load.loaded()).toBe(false);
            dispose();
        });
    });

    it("stays unloaded after a failure and clears the failure on reset", () => {
        createRoot((dispose) => {
            const load = createLoadTracker();

            load.profileArrived();
            load.fail();

            expect(load.loaded()).toBe(false);
            expect(load.failed()).toBe(true);

            load.reset();
            expect(load.failed()).toBe(false);
            dispose();
        });
    });
});
