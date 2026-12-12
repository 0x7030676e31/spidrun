import {
    challengeConfig,
    createPiDigits,
    RANKED_LOCKOUT_MS,
    type RunRecord,
    type SequenceConfig,
} from "@spidrun/core";
import { createRoot } from "solid-js";
import { describe, expect, it } from "vitest";

import { createSequenceController, type SequenceController } from "../src/state/sequenceController";
import { createFakeClock } from "./support/fakeClock";

const PI =
    "14159265358979323846264338327950288419716939937510582097494459230781640628620899862803482534211706798214808651328230664709384460955058223172535940812848111745028410270193852110555964462294895493038196";
const pi = createPiDigits(PI);
const digitAt = (pos: number): number => Number(PI[pos - 1]);

const prompts = [
    { shownFrom: 1, shownTo: 3, answerFrom: 4, answerTo: 5 },
    { shownFrom: 6, shownTo: 8, answerFrom: 9, answerTo: 10 },
];

function setup(config: SequenceConfig, mode: "sequence" | "challenge", startAt: number) {
    const clock = createFakeClock(startAt);
    const records: RunRecord[] = [];
    let controller!: SequenceController;

    createRoot(() => {
        controller = createSequenceController({
            pi,
            config,
            mode,
            clock,
            rollover: [],
            onFinished: (record) => records.push(record),
        });
    });

    return { clock, records, controller };
}

describe("createSequenceController", () => {
    it("saves a record when the last prompt is answered", () => {
        const { clock, records, controller } = setup(
            challengeConfig(prompts, "classic"),
            "challenge",
            1_000_000,
        );

        controller.digit(digitAt(4));
        controller.digit(digitAt(5));
        // Each finished prompt locks input for the lockout.
        clock.advance(RANKED_LOCKOUT_MS);
        controller.digit(digitAt(9));
        controller.digit(digitAt(10));

        expect(records).toHaveLength(1);
        expect(records[0]?.challengePassed).toBe(true);
    });

    it("saves a mid-challenge quit with challengePassed false", () => {
        const { clock, records, controller } = setup(
            challengeConfig(prompts, "classic"),
            "challenge",
            1_000_000,
        );

        controller.digit(digitAt(4));
        controller.digit(digitAt(5));
        clock.advance(2000);
        controller.quit();

        expect(controller.state().endedAt).not.toBeNull();
        expect(records).toHaveLength(1);
        expect(records[0]?.challengePassed).toBe(false);
        expect(records[0]?.durationMs).toBe(2000);
    });

    it("does not save a quit before any input", () => {
        const { records, controller } = setup(challengeConfig(prompts, "classic"), "challenge", 1_000_000);

        controller.quit();

        expect(records).toHaveLength(0);
    });

    it("applies runway input synchronously and finishes once", () => {
        const { records, controller } = setup(challengeConfig(prompts, "runway"), "sequence", 1_000_000);

        controller.digit(digitAt(4));
        controller.digit(digitAt(5));
        controller.submit();
        controller.digit(digitAt(9));
        controller.backspace();
        controller.digit(digitAt(9));
        controller.digit(digitAt(10));
        controller.submit();
        controller.quit();

        expect(records).toHaveLength(1);
        expect(records[0]?.digits).toBe(4);
    });
});
