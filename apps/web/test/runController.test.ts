import {
    createPiDigits,
    type RolloverChange,
    type RunConfig,
    type RunEvent,
    type RunRecord,
    rankedRunConfig,
} from "@spidrun/core";
import { createRoot } from "solid-js";
import { describe, expect, it, vi } from "vitest";

import { createRunController, type RunController } from "../src/state/runController";
import { createFakeClock } from "./support/fakeClock";

const PI =
    "14159265358979323846264338327950288419716939937510582097494459230781640628620899862803482534211706798214808651328230664709384460955058223172535940812848111745028410270193852110555964462294895493038196";
const pi = createPiDigits(PI);
const digitAt = (pos: number): number => Number(PI[pos - 1]);

const practice: RunConfig = {
    mode: "practice",
    inputStyle: "classic",
    startDigit: 1,
    endDigit: null,
    lives: null,
    lockoutMs: 0,
    idleTimeoutMs: null,
    maxDurationMs: null,
    chunkTarget: null,
};

function setup(config: RunConfig, startAt: number, rollover: RolloverChange[] = []) {
    const clock = createFakeClock(startAt);
    const records: RunRecord[] = [];
    let controller!: RunController;

    createRoot(() => {
        controller = createRunController({
            pi,
            config,
            clock,
            rollover,
            threshold: null,
            onFinished: (record) => records.push(record),
        });
    });

    return { clock, records, controller };
}

describe("createRunController", () => {
    it("applies ten digits typed within 100 ms, in order", () => {
        const { clock, controller } = setup(practice, 1_000_000);

        for (let pos = 1; pos <= 10; pos++) {
            controller.digit(digitAt(pos));
            clock.advance(10);
        }

        expect(controller.state().correctCount).toBe(10);
        expect(controller.state().entries.map((e) => e.pos)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });

    it("ends on an idle tick and finishes once with durationMs = lastInputAt - startedAt", () => {
        const config = rankedRunConfig({ inputStyle: "classic", idleTimeoutMs: 5000 });
        const { clock, records, controller } = setup(config, 1_000_000);

        controller.digit(digitAt(1));
        clock.advance(300);
        controller.digit(digitAt(2));
        clock.advance(10 * 60_000);

        expect(controller.state().endedAt).not.toBeNull();
        expect(records).toHaveLength(1);
        expect(records[0]?.durationMs).toBe(300);
        expect(clock.activeIntervals()).toBe(0);

        controller.quit();
        clock.advance(5000);

        expect(records).toHaveLength(1);
    });

    it("does not call onFinished when quitting a run that never started", () => {
        const { records, controller } = setup(practice, 1_000_000);

        controller.quit();

        expect(controller.state().endedAt).not.toBeNull();
        expect(records).toHaveLength(0);
    });

    it("saves a started run on quit", () => {
        const { records, controller } = setup(practice, 1_000_000);

        controller.digit(digitAt(1));
        controller.quit();

        expect(records).toHaveLength(1);
        expect(records[0]?.digits).toBe(1);
    });

    it("uses the start day when a run crosses midnight", () => {
        const start = new Date(2026, 11, 11, 23, 58).getTime();
        const { clock, records, controller } = setup(practice, start);

        controller.digit(digitAt(1));
        clock.advance(5 * 60_000);
        controller.quit();

        expect(records[0]?.localDay).toBe("2026-12-11");
    });

    it("assigns a run started before the rollover hour to the previous day", () => {
        const start = new Date(2026, 11, 11, 1, 30).getTime();
        const { records, controller } = setup(practice, start, [{ effectiveFrom: "0000-00-00", hour: 2 }]);

        controller.digit(digitAt(1));
        controller.quit();

        expect(records[0]?.localDay).toBe("2026-12-10");
    });

    it("delivers milestone events in order, only the new ones per action", () => {
        const { controller } = setup(practice, 1_000_000);
        const batches: RunEvent[][] = [];
        controller.onEvents((events) => batches.push(events));

        for (let pos = 1; pos <= 20; pos++) {
            controller.digit(digitAt(pos));
        }

        expect(batches).toHaveLength(20);
        expect(batches.every((events) => events.length >= 1)).toBe(true);
        expect(batches[0]?.map((e) => e.type)).toEqual(["correct"]);
        expect(batches[19]?.map((e) => e.type)).toEqual(["correct", "milestone"]);
    });

    it("stops ticking after dispose and never finishes", () => {
        const config = rankedRunConfig({ inputStyle: "classic", idleTimeoutMs: 5000 });
        const { clock, records, controller } = setup(config, 1_000_000);

        controller.digit(digitAt(1));
        controller.dispose();
        clock.advance(10 * 60_000);

        expect(clock.activeIntervals()).toBe(0);
        expect(controller.state().endedAt).toBeNull();
        expect(records).toHaveLength(0);
    });

    it("still saves the run when an events listener throws", () => {
        const { records, controller } = setup(practice, 1_000_000);
        const errors = vi.spyOn(console, "error").mockImplementation(() => {});
        controller.onEvents(() => {
            throw new Error("listener failed");
        });

        controller.digit(digitAt(1));
        controller.quit();

        expect(records).toHaveLength(1);
        errors.mockRestore();
    });
});
