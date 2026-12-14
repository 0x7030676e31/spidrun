import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import {
    createPiDigits,
    dailyChallengePrompts,
    dayKeyAt,
    defaultProfile,
    RANKED_LOCKOUT_MS,
    type RunRecord,
    referenceBest,
} from "@spidrun/core";
import piText from "@spidrun/core/data/pi-100k.txt?raw";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Feedback } from "../../src/lib/feedback";
import Challenge from "../../src/screens/Challenge";
import Sequence from "../../src/screens/Sequence";
import { createFakeClock } from "../support/fakeClock";
import { quitRun } from "../support/quitRun";
import { renderWithAppState } from "../support/testAppState";

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

const pi = createPiDigits(piText.trim());
const NOW = new Date(2026, 11, 11, 12);
const WRONG_DIGIT_OFFSET = 1;

function stubFeedback(): Feedback {
    return {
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
    };
}

const press = (digit: number): boolean =>
    fireEvent.pointerDown(screen.getByRole("button", { name: String(digit) }), {
        button: 0,
        pointerType: "touch",
    });

function fill(name: string, value: string): void {
    fireEvent.input(document.querySelector(`input[name="${name}"]`) as HTMLInputElement, {
        target: { value },
    });
}

function renderSequence(overrides: Parameters<typeof renderWithAppState>[1] = {}) {
    const clock = createFakeClock(NOW.getTime());
    const feedback = stubFeedback();

    return {
        clock,
        feedback,
        ...renderWithAppState(() => <Sequence clock={clock} feedback={feedback} />, {
            now: NOW,
            ...overrides,
        }),
    };
}

function renderChallenge(overrides: Parameters<typeof renderWithAppState>[1] = {}) {
    const clock = createFakeClock(NOW.getTime());
    const feedback = stubFeedback();

    return {
        clock,
        feedback,
        ...renderWithAppState(() => <Challenge clock={clock} feedback={feedback} />, {
            now: NOW,
            ...overrides,
        }),
    };
}

const start = (): boolean => fireEvent.click(screen.getByRole("button", { name: "Start" }));

function todayPrompts(uid = "test-user") {
    const day = dayKeyAt(NOW, defaultProfile().rollover);

    return dailyChallengePrompts(day, uid, referenceBest([], defaultProfile().referenceBest));
}

describe("Sequence setup", () => {
    it("rejects a range too small for the lengths", () => {
        renderSequence();
        fill("from", "1");
        fill("to", "8");
        start();

        expect(screen.getByText("Range too small for these lengths")).toBeTruthy();
        expect(screen.queryByText(/ \/ /)).toBeNull();
    });

    it("rejects a range beyond the loaded digits", () => {
        renderSequence();
        fill("to", String(pi.length + 1));
        start();

        expect(screen.getByRole("alert")).toBeTruthy();
    });

    it("starts a run that shows the prompt's shown digits", () => {
        const { container } = renderSequence();
        fill("from", "1");
        fill("to", "10");
        fill("count", "1");
        start();

        expect(container.querySelector("[data-shown]")?.textContent).toBe("14159");
    });

    it("saves a sequence record and shows the score when the prompts are answered", () => {
        const { container, saveRun } = renderSequence();
        fill("from", "1");
        fill("to", "10");
        fill("count", "1");
        start();

        for (const char of "26535") {
            press(Number(char));
        }

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "sequence", challengePassed: null });
        expect(container.querySelector('[data-result="score"]')?.textContent).toBe("1 / 1");
        expect(container.querySelector('[data-result="xp-gained"]')?.textContent).toBe(
            `+${saveRun.mock.calls[0]?.[0].digits} XP`,
        );
    });

    it("counts the score up without ticking", () => {
        vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
        const { feedback } = renderSequence();
        fill("from", "1");
        fill("to", "10");
        fill("count", "1");
        start();

        for (const char of "26535") {
            press(Number(char));
        }

        expect(feedback.tick).not.toHaveBeenCalled();
    });

    it("keeps the input style it started with when the profile changes mid-run", () => {
        const { container, updateProfile } = renderSequence();
        fill("from", "1");
        fill("to", "10");
        fill("count", "1");
        start();
        updateProfile({ inputStyle: "runway" });
        press(2);

        expect(container.querySelectorAll("[data-pending]")).toHaveLength(0);
        expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
    });

    it("saves a started session when the screen is left", () => {
        const { saveRun, unmount } = renderSequence();
        fill("from", "1");
        fill("to", "10");
        fill("count", "3");
        start();
        press(2);
        unmount();

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "sequence", digits: 1 });
    });

    it("restarts from the question with a fresh session, saving nothing", () => {
        const { container, saveRun } = renderSequence();
        fill("from", "1");
        fill("to", "10");
        fill("count", "1");
        start();
        press(2);
        fireEvent.click(screen.getByRole("button", { name: "Quit" }));
        fireEvent.click(screen.getByRole("button", { name: "Restart" }));

        expect(screen.queryByRole("dialog")).toBeNull();
        expect(saveRun).not.toHaveBeenCalled();

        for (const char of "26535") {
            press(Number(char));
        }

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(container.querySelector('[data-result="score"]')?.textContent).toBe("1 / 1");
    });

    it("ends and saves the session once from the Quit button", () => {
        const { saveRun, container } = renderSequence();
        fill("from", "1");
        fill("to", "10");
        fill("count", "3");
        start();
        press(2);
        const quitButton = screen.getByRole("button", { name: "Quit" });
        expect(quitButton.textContent).toBe("");
        expect(quitButton.querySelector("svg")).not.toBeNull();
        quitRun();

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "sequence" });
        expect(container.querySelector('[data-result="score"]')).not.toBeNull();
    });

    it("saves nothing when the screen is left before the first input", () => {
        const { saveRun, unmount } = renderSequence();
        fill("from", "1");
        fill("to", "10");
        start();
        unmount();

        expect(saveRun).not.toHaveBeenCalled();
    });
});

describe("Challenge", () => {
    it("shows the same first prompt on two mounts for a day and uid", () => {
        const first = renderChallenge();
        start();
        const a = first.container.querySelector("[data-shown]")?.textContent;
        cleanup();

        const second = renderChallenge();
        start();
        const b = second.container.querySelector("[data-shown]")?.textContent;

        expect(a).toBeTruthy();
        expect(a).toBe(b);
    });

    it("asks to sign in when there is no user", () => {
        renderChallenge({ user: null });

        expect(screen.getByText(/sign in/i)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    });

    it("says what today's challenge asks before it starts", () => {
        const { container } = renderChallenge();
        const prompts = todayPrompts();
        const facts = container.querySelector("[data-challenge-facts]")?.textContent ?? "";

        expect(facts).toContain(`Prompts${prompts.length}`);
        expect(facts).toContain(`To pass${Math.ceil(prompts.length * 0.8)}`);
        expect(container.querySelectorAll("[data-challenge-day]")).toHaveLength(7);
    });

    it("shows today's status and attempts", () => {
        const day = dayKeyAt(NOW, defaultProfile().rollover);
        const passed = { mode: "challenge", localDay: day, challengePassed: true } as RunRecord;
        const failed = { mode: "challenge", localDay: day, challengePassed: false } as RunRecord;

        const { container } = renderChallenge({ runs: [passed, failed] });

        expect(container.querySelector("[data-status]")?.textContent).toBe("Passed today");
        expect(container.querySelector("[data-attempts]")?.textContent).toContain("2");
    });

    it("shows Not passed yet when today's attempts all failed", () => {
        const day = dayKeyAt(NOW, defaultProfile().rollover);
        const failed = { mode: "challenge", localDay: day, challengePassed: false } as RunRecord;

        const { container } = renderChallenge({ runs: [failed] });

        expect(container.querySelector("[data-status]")?.textContent).toBe("Not passed yet");
        expect(container.querySelector("[data-attempts]")?.textContent).toContain("1");
    });

    it("keeps the input style it started with when the profile changes mid-run", () => {
        const { container, updateProfile } = renderChallenge();
        start();
        updateProfile({ inputStyle: "runway" });
        press(pi.at(todayPrompts()[0]?.answerFrom ?? 1));

        expect(container.querySelectorAll("[data-pending]")).toHaveLength(0);
        expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
    });

    it("shows Passed and saves challengePassed when at least 80% of prompts pass", () => {
        const { clock, container, saveRun, feedback } = renderChallenge();
        start();

        const prompts = todayPrompts();
        const minimum = Math.ceil(prompts.length * 0.8);

        prompts.forEach((prompt, i) => {
            for (let pos = prompt.answerFrom; pos <= prompt.answerTo; pos++) {
                const right = pi.at(pos);

                press(i < minimum ? right : (right + WRONG_DIGIT_OFFSET) % 10);

                if (i >= minimum) {
                    break;
                }
            }

            // Each finished prompt locks input for the challenge's lockout.
            clock.advance(RANKED_LOCKOUT_MS);
        });

        // Passing makes today done, so the streak celebration comes first.
        expect(container.querySelector("[data-streak-celebration]")).not.toBeNull();
        // The run's own pass chime is the moment's sound; no fanfare on top of it.
        expect(feedback.runEnded).toHaveBeenCalledTimes(1);
        expect(feedback.fanfare).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "Continue" }));

        expect(container.querySelector('[data-result="verdict"]')?.textContent).toBe("Passed");
        expect(container.querySelector("[data-mood]")?.getAttribute("data-mood")).toBe("cheer");
        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "challenge", challengePassed: true });
    });

    it("shows Not passed when fewer than 80% of prompts pass", () => {
        const { clock, container, saveRun } = renderChallenge();
        start();

        const prompts = todayPrompts();
        const minimum = Math.ceil(prompts.length * 0.8);

        prompts.forEach((prompt, i) => {
            for (let pos = prompt.answerFrom; pos <= prompt.answerTo; pos++) {
                const right = pi.at(pos);

                press(i < minimum - 1 ? right : (right + WRONG_DIGIT_OFFSET) % 10);

                if (i >= minimum - 1) {
                    break;
                }
            }

            // Each finished prompt locks input for the challenge's lockout.
            clock.advance(RANKED_LOCKOUT_MS);
        });

        expect(container.querySelector('[data-result="verdict"]')?.textContent).toBe("Not passed");
        expect(container.querySelector("[data-mood]")?.getAttribute("data-mood")).toBe("oops");
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ challengePassed: false });
    });
});
