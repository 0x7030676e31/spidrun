import { afterEach, describe, expect, it, vi } from "vitest";

import { createWebFeedback } from "../src/lib/feedback";

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
});

function stubAudioContext() {
    const construct = vi.fn();

    class FakeAudioContext {
        state = "running";
        currentTime = 0;
        destination = {};

        constructor() {
            construct();
        }

        createOscillator() {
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

    return construct;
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
});
