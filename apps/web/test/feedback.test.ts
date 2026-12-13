import { afterEach, describe, expect, it, vi } from "vitest";

import { createWebFeedback } from "../src/lib/feedback";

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
    it("does nothing harmful without vibrate or Web Audio", () => {
        const feedback = createWebFeedback({ sound: () => true, haptics: () => true });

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
        const options = { sound: () => true, haptics: () => false };

        fresh(options).key(true);
        fresh(options).key(false);
        fresh(options).lifeLost();

        expect(construct).toHaveBeenCalledTimes(1);
    });

    it("plays the run-end chimes and streak tones, and nothing with sound off", async () => {
        const audio = stubAudioContext();
        const { createWebFeedback: fresh } = await import("../src/lib/feedback");
        let sound = true;
        const feedback = fresh({ sound: () => sound, haptics: () => false });

        feedback.runEnded("done");
        feedback.runEnded("best");
        feedback.streak(25);

        const played = audio.oscillator.mock.calls.length;

        expect(played).toBeGreaterThan(3);

        sound = false;
        feedback.runEnded("best");
        feedback.streak(100);

        expect(audio.oscillator).toHaveBeenCalledTimes(played);
    });
});
