import { describe, expect, it } from "vitest";

import { createWebFeedback } from "../src/lib/feedback";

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
});
