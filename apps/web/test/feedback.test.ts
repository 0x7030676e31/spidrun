import type { RunEvent, VibrationLevel } from "@spidrun/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createWebFeedback, type Feedback, streakSounder } from "../src/lib/feedback";

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
});

function stubAudioContext() {
    const construct = vi.fn();
    const oscillator = vi.fn();

    class FakeAudioContext {
        state = "running";
        currentTime = 0;
        destination = {};

        constructor() {
            construct();
        }

        createOscillator() {
            oscillator();

            return {
                frequency: { value: 0 },
                connect: (node: unknown) => node,
                start: vi.fn(),
                stop: vi.fn(),
            };
        }

        createGain() {
            return {
                gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
                connect: (node: unknown) => node,
            };
        }
    }

    vi.stubGlobal("AudioContext", FakeAudioContext);

    return Object.assign(construct, { oscillator });
}

describe("createWebFeedback", () => {
    it("plays louder as the volume goes up", async () => {
        const levels: number[] = [];

        class LoggingAudioContext {
            state = "running";
            currentTime = 0;
            destination = {};

            createOscillator() {
                return { frequency: { value: 0 }, connect: (node: unknown) => node, start() {}, stop() {} };
            }

            createGain() {
                return {
                    gain: {
                        setValueAtTime: (v: number) => levels.push(v),
                        exponentialRampToValueAtTime() {},
                    },
                    connect: (node: unknown) => node,
                };
            }
        }

        vi.stubGlobal("AudioContext", LoggingAudioContext);
        const { createWebFeedback: fresh } = await import("../src/lib/feedback");
        let volume = 50;
        const feedback = fresh({ volume: () => volume, vibration: () => 0 });

        feedback.key(true);
        volume = 100;
        feedback.key(true);

        expect(levels).toEqual([0.08, 0.16]);
    });

    it("does nothing harmful without vibrate or Web Audio", () => {
        const feedback = createWebFeedback({ volume: () => 50, vibration: () => 2 });

        expect(() => {
            feedback.key(true);
            feedback.key(false);
            feedback.lifeLost();
            feedback.milestone(1000);
        }).not.toThrow();
    });

    it("shares one AudioContext between instances", async () => {
        const construct = stubAudioContext();
        const { createWebFeedback: fresh } = await import("../src/lib/feedback");
        const options = { volume: () => 50, vibration: () => 0 as const };

        fresh(options).key(true);
        fresh(options).key(false);
        fresh(options).lifeLost();

        expect(construct).toHaveBeenCalledTimes(1);
    });

    it("plays the run-end chimes and streak tones, and nothing with sound off", async () => {
        const audio = stubAudioContext();
        const { createWebFeedback: fresh } = await import("../src/lib/feedback");
        let volume = 50;
        const feedback = fresh({ volume: () => volume, vibration: () => 0 });

        feedback.runEnded("done");
        feedback.runEnded("best");
        feedback.streak(25);

        const played = audio.oscillator.mock.calls.length;

        expect(played).toBeGreaterThan(3);

        volume = 0;
        feedback.runEnded("best");
        feedback.streak(100);

        expect(audio.oscillator).toHaveBeenCalledTimes(played);
    });

    it("sounds the interface's steps, folds and tabs, and nothing with sound off", async () => {
        const audio = stubAudioContext();
        const { createWebFeedback: fresh } = await import("../src/lib/feedback");
        let volume = 50;
        const feedback = fresh({ volume: () => volume, vibration: () => 0 });

        feedback.step();
        feedback.toggle(true);
        feedback.toggle(false);
        feedback.tab();
        feedback.chest?.(1, 0, false);
        feedback.chest?.(2, 1, true);
        feedback.chest?.(3, 1, false);

        const played = audio.oscillator.mock.calls.length;

        expect(played).toBeGreaterThanOrEqual(11);

        volume = 0;
        feedback.step();
        feedback.toggle(true);
        feedback.tab();
        feedback.chest?.(1, 0, false);
        feedback.chest?.(2, 1, true);
        feedback.chest?.(3, 1, false);

        expect(audio.oscillator).toHaveBeenCalledTimes(played);
    });

    it("buzzes a slider step only when vibration is on", async () => {
        const vibrate = vi.fn();
        vi.stubGlobal("navigator", { vibrate });
        const { createWebFeedback: fresh } = await import("../src/lib/feedback");
        let vibration: VibrationLevel = 2;
        const feedback = fresh({ volume: () => 0, vibration: () => vibration });

        feedback.step();
        expect(vibrate).toHaveBeenCalledTimes(1);

        vibration = 0;
        feedback.step();
        expect(vibrate).toHaveBeenCalledTimes(1);
    });
});

describe("streakSounder", () => {
    const correct = (n: number): RunEvent[] =>
        Array.from({ length: n }, (_, i) => ({ type: "correct" as const, pos: i + 1, t: 0 }));
    const stub = (): Feedback => ({
        key: vi.fn(),
        lifeLost: vi.fn(),
        milestone: vi.fn(),
        runEnded: vi.fn(),
        streak: vi.fn(),
        tick: vi.fn(),
        stamp: vi.fn(),
        fanfare: vi.fn(),
        step: vi.fn(),
        toggle: vi.fn(),
        tab: vi.fn(),
    });

    it("sounds a tier once, when it is reached", () => {
        const feedback = stub();
        const sound = streakSounder(feedback);

        sound(correct(24));
        sound(correct(25));
        sound(correct(26));

        expect(feedback.streak).toHaveBeenCalledTimes(1);
        expect(feedback.streak).toHaveBeenCalledWith(25);
    });

    it("stays quiet when a milestone sounds on the same digit", () => {
        const feedback = stub();
        const sound = streakSounder(feedback);
        const events = correct(99);

        sound(events);
        sound([
            ...events,
            { type: "correct", pos: 100, t: 0 },
            { type: "milestone", count: 100, tier: 100, t: 0 },
        ]);

        expect(feedback.streak).not.toHaveBeenCalledWith(100);
    });
});
