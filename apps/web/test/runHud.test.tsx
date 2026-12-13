import { cleanup, render } from "@solidjs/testing-library";
import { createRun, noMercyRunConfig, type RunConfig, type RunState, type SplitRow } from "@spidrun/core";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";

import RunHud, { heatLevel } from "../src/components/RunHud/RunHud";
import SplitsTable from "../src/components/SplitsTable/SplitsTable";

afterEach(cleanup);

const config: RunConfig = {
    mode: "ranked",
    inputStyle: "classic",
    startDigit: 1,
    endDigit: null,
    lives: 3,
    lockoutMs: 0,
    idleTimeoutMs: null,
    maxDurationMs: null,
    chunkTarget: null,
};

function stateWith(patch: Partial<RunState>): RunState {
    return { ...createRun(config), startedAt: 1000, ...patch };
}

describe("RunHud", () => {
    it("shows the No mercy multiplier in place of the hearts", () => {
        const state: RunState = {
            ...createRun(noMercyRunConfig({ inputStyle: "classic" })),
            startedAt: 1000,
            correctCount: 120,
        };
        const { container } = render(() => (
            <RunHud state={state} now={() => 2000} timer="live" pbSplits={null} goal={null} />
        ));

        expect(container.querySelector("[data-multiplier]")?.textContent).toBe("×1.5");
        expect(container.querySelector("[data-life]")).toBeNull();
    });

    it("shows the count in the tier color for about a second after a 500 milestone", () => {
        const [now, setNow] = createSignal(5000);
        const state = stateWith({
            correctCount: 500,
            events: [{ type: "milestone", count: 500, tier: 500, t: 5000 }],
        });
        const { container } = render(() => (
            <RunHud state={state} now={now} timer="live" pbSplits={null} goal={null} />
        ));
        const count = (): Element | null => container.querySelector("[data-count]");

        expect(count()?.getAttribute("data-milestone")).toBe("500");

        setNow(5900);
        expect(count()?.getAttribute("data-milestone")).toBe("500");

        setNow(6100);
        expect(count()?.hasAttribute("data-milestone")).toBe(false);
    });

    it("does not flash for the smaller tiers", () => {
        const state = stateWith({
            correctCount: 100,
            events: [{ type: "milestone", count: 100, tier: 100, t: 5000 }],
        });
        const { container } = render(() => (
            <RunHud state={state} now={() => 5100} timer="live" pbSplits={null} goal={null} />
        ));

        expect(container.querySelector("[data-count]")?.hasAttribute("data-milestone")).toBe(false);
    });

    it("shows time live and hides it in end mode until the run ends", () => {
        const running = stateWith({});
        const live = render(() => (
            <RunHud state={running} now={() => 6000} timer="live" pbSplits={null} goal={null} />
        ));
        expect(live.container.querySelector("[data-time]")?.textContent).toBe("0:05");
        cleanup();

        const hidden = render(() => (
            <RunHud state={running} now={() => 6000} timer="end" pbSplits={null} goal={null} />
        ));
        expect(hidden.container.querySelector("[data-time]")).toBeNull();
        cleanup();

        const ended = stateWith({ endedAt: 66000 });
        const shown = render(() => (
            <RunHud state={ended} now={() => 99000} timer="end" pbSplits={null} goal={null} />
        ));
        expect(shown.container.querySelector("[data-time]")?.textContent).toBe("1:05");
    });

    it("shows digits per second, hidden in end mode until the run ends", () => {
        const running = stateWith({ correctCount: 10 });
        const live = render(() => (
            <RunHud state={running} now={() => 6000} timer="live" pbSplits={null} goal={null} />
        ));
        expect(live.container.querySelector("[data-dps]")?.textContent).toBe("2.0/s");
        cleanup();

        const hidden = render(() => (
            <RunHud state={running} now={() => 6000} timer="end" pbSplits={null} goal={null} />
        ));
        expect(hidden.container.querySelector("[data-dps]")).toBeNull();
    });

    it("renders lives as hearts with spent ones marked", () => {
        const { container } = render(() => (
            <RunHud
                state={stateWith({ livesLeft: 2 })}
                now={() => 1000}
                timer="live"
                pbSplits={null}
                goal={null}
            />
        ));
        const lives = container.querySelectorAll("[data-life]");

        expect(lives).toHaveLength(3);
        expect([...lives].map((l) => l.getAttribute("data-life"))).toEqual(["full", "full", "spent"]);
        expect(lives[0]?.querySelector("svg")).not.toBeNull();
    });

    it("renders no lives without lives", () => {
        const { container } = render(() => (
            <RunHud
                state={stateWith({ livesLeft: null })}
                now={() => 1000}
                timer="live"
                pbSplits={null}
                goal={null}
            />
        ));

        expect(container.querySelector("[data-life]")).toBeNull();
    });

    it("glows the count at a typing streak of 25, 50 and 100", () => {
        const streakOf = (n: number) =>
            stateWith({
                events: Array.from({ length: n }, (_, i) => ({ type: "correct" as const, pos: i + 1, t: 0 })),
            });
        const tierAt = (n: number) => {
            const { container } = render(() => (
                <RunHud state={streakOf(n)} now={() => 1000} timer="live" pbSplits={null} goal={null} />
            ));
            const tier = container.querySelector("[data-count]")?.getAttribute("data-streak");
            cleanup();

            return tier;
        };

        expect(tierAt(24)).toBeNull();
        expect(tierAt(25)).toBe("25");
        expect(tierAt(60)).toBe("50");
        expect(tierAt(100)).toBe("100");
    });

    it("glows the pace at 1.25 times the usual pace", () => {
        const running = stateWith({ correctCount: 10 });
        const hot = (usualPace: number) => {
            const { container } = render(() => (
                <RunHud
                    state={running}
                    now={() => 6000}
                    timer="live"
                    pbSplits={null}
                    goal={null}
                    usualPace={usualPace}
                />
            ));
            const glowing = container.querySelector("[data-dps]")?.hasAttribute("data-pace-hot");
            cleanup();

            return glowing;
        };

        expect(hot(1.6)).toBe(true);
        expect(hot(1.7)).toBe(false);
    });

    it("fills a goal bar to the digit reached when asked", () => {
        const { container } = render(() => (
            <RunHud
                state={stateWith({ cursor: 51 })}
                now={() => 1000}
                timer="live"
                pbSplits={null}
                goal={200}
                goalProgress
            />
        ));
        const bar = container.querySelector<HTMLElement>("[data-goal-progress]");

        expect(bar?.style.getPropertyValue("--fill")).toBe("0.25");
        expect(bar?.getAttribute("aria-valuenow")).toBe("50");
        cleanup();

        const start = render(() => (
            <RunHud
                state={stateWith({})}
                now={() => 1000}
                timer="live"
                pbSplits={null}
                goal={200}
                goalProgress
            />
        ));

        expect(start.container.querySelector("[data-goal-progress]")).not.toBeNull();
        cleanup();

        const off = render(() => (
            <RunHud
                state={stateWith({ cursor: 51 })}
                now={() => 1000}
                timer="live"
                pbSplits={null}
                goal={200}
            />
        ));

        expect(off.container.querySelector("[data-goal-progress]")).toBeNull();
    });

    it("marks the goal once reached", () => {
        const below = render(() => (
            <RunHud
                state={stateWith({ correctCount: 9 })}
                now={() => 1000}
                timer="live"
                pbSplits={null}
                goal={10}
            />
        ));
        expect(below.container.querySelector("[data-goal-reached]")).toBeNull();
        cleanup();

        const reached = render(() => (
            <RunHud
                state={stateWith({ correctCount: 10 })}
                now={() => 1000}
                timer="live"
                pbSplits={null}
                goal={10}
            />
        ));
        expect(reached.container.querySelector("[data-goal-reached]")).not.toBeNull();
    });

    it("shows the delta of the latest split against the pb", () => {
        const { container } = render(() => (
            <RunHud
                state={stateWith({ splits: [5000, 11000] })}
                now={() => 12000}
                timer="live"
                pbSplits={[5000, 10000]}
                goal={null}
            />
        ));
        const delta = container.querySelector("[data-split-delta]");

        expect(delta?.getAttribute("data-split-delta")).toBe("behind");
        expect(delta?.textContent).toBe("+1.0s");
    });
});

describe("heatLevel", () => {
    it("steps at 1, 2 and 3 digits per second", () => {
        expect([0.5, 1, 2.9, 3].map(heatLevel)).toEqual([0, 1, 2, 3]);
    });
});

describe("SplitsTable", () => {
    it("marks ahead, behind and gold rows", () => {
        const rows: SplitRow[] = [
            { index: 0, elapsedMs: 5000, segmentMs: 5000, deltaVsPbMs: -500, gold: true },
            { index: 1, elapsedMs: 11000, segmentMs: 6000, deltaVsPbMs: 700, gold: false },
            { index: 2, elapsedMs: 17000, segmentMs: 6000, deltaVsPbMs: null, gold: false },
        ];
        const { container } = render(() => <SplitsTable rows={rows} />);
        const trs = container.querySelectorAll("tbody tr");

        expect(trs[0]?.getAttribute("data-delta")).toBe("ahead");
        expect(trs[0]?.hasAttribute("data-gold")).toBe(true);
        expect(trs[1]?.getAttribute("data-delta")).toBe("behind");
        expect(trs[1]?.hasAttribute("data-gold")).toBe(false);
        expect(trs[2]?.hasAttribute("data-delta")).toBe(false);
    });
});
