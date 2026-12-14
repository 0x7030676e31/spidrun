import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import type { RunRecord } from "@spidrun/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Feedback } from "../../src/lib/feedback";
import Ranked from "../../src/screens/Ranked";
import { createFakeClock } from "../support/fakeClock";
import { escapeRun, quitRun } from "../support/quitRun";
import { renderWithAppState } from "../support/testAppState";

afterEach(() => {
    cleanup();
    localStorage.clear();
});

const PI = "14159265358979323846";
const LOCKOUT_PAST_MS = 900;
const WRONG_DIGIT = 0;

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

function startRun(overrides: Parameters<typeof renderWithAppState>[1] = {}) {
    const clock = createFakeClock(new Date(2026, 11, 11, 12).getTime());
    const feedback = stubFeedback();
    const view = renderWithAppState(() => <Ranked clock={clock} feedback={feedback} />, overrides);

    fireEvent.click(screen.getByRole("button", { name: /^Start(?: No Mercy)?$/ }));

    return { ...view, clock, feedback };
}

const press = (digit: number): boolean =>
    fireEvent.pointerDown(screen.getByRole("button", { name: String(digit) }), {
        button: 0,
        pointerType: "touch",
    });

describe("Ranked", () => {
    it("shows the input style with a way to change it", () => {
        renderWithAppState(() => <Ranked clock={createFakeClock(0)} feedback={stubFeedback()} />, {
            profile: { inputStyle: "runway" },
        });

        expect(screen.getByText("Runway input")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Change" }).getAttribute("href")).toBe("/settings");
        expect(screen.getByRole("button", { name: /^Start(?: No Mercy)?$/ })).toBeTruthy();
    });

    it("disables Start while pi is loading", () => {
        renderWithAppState(() => <Ranked clock={createFakeClock(0)} feedback={stubFeedback()} />, {
            pi: undefined,
        });

        expect(
            (screen.getByRole("button", { name: /^Start(?: No Mercy)?$/ }) as HTMLButtonElement).disabled,
        ).toBe(true);
    });

    it("counts the first five correct digits in the HUD", () => {
        const { container, feedback } = startRun();

        for (const char of PI.slice(0, 5)) {
            press(Number(char));
        }

        expect(container.querySelector("[data-count]")?.textContent).toBe("5");
        expect(feedback.key).toHaveBeenCalledWith(true);
    });

    it("ends on the third wrong digit, saves the ranked run and shows the results", () => {
        const { container, clock, saveRun } = startRun();

        for (const char of PI.slice(0, 5)) {
            press(Number(char));
        }

        for (let i = 0; i < 3; i++) {
            clock.advance(LOCKOUT_PAST_MS);
            press(WRONG_DIGIT);
        }

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "ranked", digits: 5 });
        expect(container.querySelector('[data-result="digits"]')?.textContent).toBe("5");
        expect(container.querySelector('[data-result="new-pb"]')).not.toBeNull();
        expect(container.querySelector('[data-result="xp-gained"]')?.textContent).toBe("+5 XP");
    });

    it("shows how far the run got toward the goal on the results", () => {
        const { container } = startRun({ profile: { goal: 20 } });
        press(Number(PI[0]));
        press(Number(PI[1]));
        quitRun();

        const bar = container.querySelector('[data-result="goal"] [role="progressbar"]');

        expect(bar?.getAttribute("aria-valuenow")).toBe("2");
        expect(screen.getByText("2 of 20 goal")).toBeTruthy();
    });

    it("chimes brighter for a new best than for a run that isn't one", () => {
        const first = startRun();
        press(Number(PI[0]));
        quitRun();

        expect(first.feedback.runEnded).toHaveBeenCalledWith("best");
        cleanup();

        const best = first.saveRun.mock.calls[0]?.[0];
        const second = startRun({ runs: best ? [{ ...best, digits: 50, endPos: 50 }] : [] });
        press(Number(PI[0]));
        quitRun();

        expect(second.feedback.runEnded).toHaveBeenCalledWith("done");
    });

    it("shows a goal bar when a goal is set and goal progress is on", () => {
        const { container } = startRun({ profile: { goal: 100 } });

        expect(container.querySelector("[data-goal-progress]")).not.toBeNull();
        cleanup();

        const off = startRun({ profile: { goal: 100, showGoalProgress: false } });

        expect(off.container.querySelector("[data-goal-progress]")).toBeNull();
    });

    it("keeps runway digits pending until Enter", () => {
        const { container } = startRun({ profile: { inputStyle: "runway" } });

        for (const char of PI.slice(0, 3)) {
            fireEvent.keyDown(window, { key: char });
        }

        expect(container.querySelectorAll("[data-pending]")).toHaveLength(3);
        expect(container.querySelector("[data-count]")?.textContent).toBe("0");

        fireEvent.keyDown(window, { key: "Enter" });

        expect(container.querySelectorAll("[data-pending]")).toHaveLength(0);
        expect(container.querySelector("[data-count]")?.textContent).toBe("3");
    });

    it("keeps a runway run's Submit key and Enter when the profile changes mid-run", () => {
        const { container, updateProfile } = startRun({ profile: { inputStyle: "runway" } });

        for (const char of PI.slice(0, 3)) {
            fireEvent.keyDown(window, { key: char });
        }

        updateProfile({ inputStyle: "classic" });

        expect(screen.getByRole("button", { name: "Submit" })).toBeTruthy();

        fireEvent.keyDown(window, { key: "Enter" });

        expect(container.querySelectorAll("[data-pending]")).toHaveLength(0);
        expect(container.querySelector("[data-count]")?.textContent).toBe("3");
    });

    it("returns to the start screen from the results", () => {
        const { clock, saveRun } = startRun();

        press(1);
        clock.advance(10);
        escapeRun();

        expect(saveRun).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole("button", { name: "Continue" }));

        expect(screen.getByRole("button", { name: /^Start(?: No Mercy)?$/ })).toBeTruthy();
    });

    it("asks before ending a started run, while the clock keeps going", () => {
        const { clock, saveRun, container } = startRun();

        press(Number(PI[0]));
        fireEvent.click(screen.getByRole("button", { name: "Quit" }));

        expect(screen.getByRole("dialog", { name: "End this run?" })).toBeTruthy();
        expect(saveRun).not.toHaveBeenCalled();

        press(Number(PI[1]));

        expect(container.querySelector("[data-count]")?.textContent).toBe("1");

        clock.advance(5000);
        fireEvent.click(screen.getByRole("button", { name: "Keep going" }));

        expect(screen.queryByRole("dialog")).toBeNull();

        press(Number(PI[1]));
        quitRun();

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0].digits).toBe(2);
        expect(saveRun.mock.calls[0]?.[0].durationMs).toBeGreaterThanOrEqual(5000);
    });

    it("restarts from the question with a fresh run, saving nothing", () => {
        const { saveRun, container } = startRun();

        press(Number(PI[0]));
        press(Number(PI[1]));
        fireEvent.click(screen.getByRole("button", { name: "Quit" }));
        fireEvent.click(screen.getByRole("button", { name: "Restart" }));

        expect(screen.queryByRole("dialog")).toBeNull();
        expect(container.querySelector("[data-count]")?.textContent).toBe("0");

        press(Number(PI[0]));

        expect(container.querySelector("[data-count]")?.textContent).toBe("1");
        expect(saveRun).not.toHaveBeenCalled();
    });

    it("asks on Escape too, and a second Escape keeps the run going", () => {
        const { saveRun } = startRun();

        press(Number(PI[0]));
        fireEvent.keyDown(window, { key: "Escape" });
        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

        expect(screen.queryByRole("dialog")).toBeNull();
        expect(saveRun).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: "Quit" })).toBeTruthy();
    });

    it("ends and saves the run once from the Quit button", () => {
        const { clock, saveRun, container } = startRun();

        press(1);
        clock.advance(10);
        const quitButton = screen.getByRole("button", { name: "Quit" });
        expect(quitButton.textContent).toBe("");
        expect(quitButton.querySelector("svg")).not.toBeNull();
        quitRun();

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "ranked", digits: 1 });
        expect(container.querySelector('[data-result="digits"]')?.textContent).toBe("1");
    });

    it("saves a started run once when the screen unmounts mid-run", () => {
        const { unmount, saveRun } = startRun();

        press(1);
        unmount();

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "ranked", digits: 1 });
    });

    it("plays no end chime when the screen is left mid-run", () => {
        const { unmount, feedback } = startRun();

        press(1);
        unmount();

        expect(feedback.runEnded).not.toHaveBeenCalled();
    });

    it("lights the streak flame only when this run made today done", () => {
        const now = new Date(2026, 11, 11, 12);
        const earlier: RunRecord = {
            mode: "ranked",
            inputStyle: "classic",
            startDigit: 1,
            endPos: 50,
            digits: 50,
            livesLeft: 0,
            durationMs: 60_000,
            splits: [],
            mistakes: [],
            chunkTarget: null,
            threshold: 1,
            challengePassed: null,
            localDay: "2026-12-11",
            createdAt: now.getTime() - 60_000,
        };
        const { container } = startRun({ now, runs: [earlier] });
        press(Number(PI[0]));
        quitRun();

        // Below today's target on a day already done: no stamp and no flame.
        expect(container.querySelector('[data-result="today-done"]')).toBeNull();
        expect(container.querySelector('[data-result="streak-lit"]')).toBeNull();
        cleanup();

        const first = startRun({ now });
        press(Number(PI[0]));
        quitRun();
        fireEvent.click(screen.getByRole("button", { name: "Continue" }));

        expect(first.container.querySelector('[data-result="streak-lit"]')).not.toBeNull();
    });

    it("celebrates the streak before the results, once a day", () => {
        const now = new Date(2026, 11, 11, 12);
        const first = startRun({ now });
        press(Number(PI[0]));
        quitRun();

        expect(first.container.querySelector("[data-streak-celebration]")).not.toBeNull();
        expect(first.container.querySelector('[data-result="digits"]')).toBeNull();
        // One sound for the moment: the fanfare, not the end chime on top of it.
        expect(first.feedback.fanfare).toHaveBeenCalledTimes(1);
        expect(first.feedback.runEnded).not.toHaveBeenCalled();
        expect(screen.getByRole("heading", { name: "1 day streak" })).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Continue" }));

        expect(first.container.querySelector("[data-streak-celebration]")).toBeNull();
        expect(first.container.querySelector('[data-result="digits"]')?.textContent).toBe("1");
        cleanup();

        // Today's done state can be lost, e.g. by a rebase; the celebration still played today.
        const again = startRun({ now });
        press(Number(PI[0]));
        quitRun();

        expect(again.container.querySelector("[data-streak-celebration]")).toBeNull();
    });

    it("does not save a run that never started when the screen unmounts", () => {
        const { unmount, saveRun } = startRun();

        unmount();

        expect(saveRun).not.toHaveBeenCalled();
    });

    describe("in No mercy", () => {
        const noMercy = (): void => localStorage.setItem("spidrun:rankedMode", "noMercy");

        it("ends on the first wrong digit and saves the run as noMercy", () => {
            noMercy();
            const { saveRun } = startRun();

            press(Number(PI[0]));
            press(WRONG_DIGIT);

            expect(saveRun).toHaveBeenCalledTimes(1);
            expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "noMercy", digits: 1 });
            expect(screen.getByText("Wrong digit")).toBeTruthy();
        });

        it("ends when the bar empties", () => {
            noMercy();
            const { saveRun, clock } = startRun();

            press(Number(PI[0]));
            clock.advance(11_000);

            expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "noMercy", digits: 1 });
            expect(screen.getByText("Too slow")).toBeTruthy();
        });

        it("keeps draining with the quit menu open", () => {
            noMercy();
            const { clock } = startRun();

            press(Number(PI[0]));
            fireEvent.click(screen.getByRole("button", { name: "Quit" }));
            clock.advance(11_000);

            expect(screen.queryByRole("dialog")).toBeNull();
            expect(screen.getByText("Too slow")).toBeTruthy();
        });

        it("shows the results within a moment of the bar emptying", () => {
            noMercy();
            const { saveRun, clock } = startRun();

            // Off the controller's one-second tick, so the empty moment falls between ticks.
            clock.advance(437);
            press(Number(PI[0]));
            let waited = 0;
            while (saveRun.mock.calls.length === 0 && waited < 20_000) {
                clock.advance(10);
                waited += 10;
            }

            expect(waited - (saveRun.mock.calls[0]?.[0].durationMs ?? 0)).toBeLessThanOrEqual(60);
        });

        it("starts the picked mode even when the choice can't be stored", () => {
            const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("blocked");
            });
            vi.spyOn(console, "warn").mockImplementation(() => {});
            const clock = createFakeClock(new Date(2026, 11, 11, 12).getTime());
            const { saveRun } = renderWithAppState(() => <Ranked clock={clock} feedback={stubFeedback()} />);

            fireEvent.click(screen.getByRole("radio", { name: /^No mercy/i }));
            fireEvent.click(screen.getByRole("button", { name: /^Start(?: No Mercy)?$/ }));
            press(Number(PI[0]));
            press(WRONG_DIGIT);
            vi.restoreAllMocks();

            expect(setItem).toHaveBeenCalled();
            expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "noMercy" });
        });

        it("shows the time-left bar and the multiplier instead of hearts", () => {
            noMercy();
            const { container } = startRun();

            expect(screen.getByRole("progressbar", { name: "Time left" })).toBeTruthy();
            expect(container.querySelector("[data-multiplier]")?.textContent).toBe("×1");
            expect(container.querySelector("[data-life]")).toBeNull();
        });
    });

    describe("page", () => {
        function record(overrides: Partial<RunRecord>): RunRecord {
            return {
                mode: "ranked",
                inputStyle: "classic",
                startDigit: 1,
                endPos: 100,
                digits: 100,
                livesLeft: 0,
                durationMs: 25_000,
                splits: [],
                mistakes: [],
                chunkTarget: null,
                threshold: 1,
                challengePassed: null,
                localDay: "2026-12-10",
                createdAt: new Date(2026, 11, 10, 12).getTime(),
                ...overrides,
            };
        }

        const renderPage = (runs: RunRecord[] = []) =>
            renderWithAppState(() => <Ranked clock={createFakeClock(0)} feedback={stubFeedback()} />, {
                runs,
            });
        const stats = (container: HTMLElement): string =>
            container.querySelector("[data-ranked-stats]")?.textContent ?? "";

        it("offers both modes, Ranked first, with each one's rule", () => {
            renderPage();
            const ranked = screen.getByRole("radio", { name: /^Ranked/ }) as HTMLInputElement;
            const noMercy = screen.getByRole("radio", { name: /^No mercy/i }) as HTMLInputElement;

            expect(ranked.checked).toBe(true);
            expect(noMercy.checked).toBe(false);
            expect(screen.getByText("3 lives. Reach 1 digit today.")).toBeTruthy();
            expect(screen.getByText("1 mistake ends it. Digits refill the meter.")).toBeTruthy();
        });

        it("turns the page red and changes the start action for No Mercy", () => {
            const { container } = renderPage();
            const glow = () => container.querySelector("[data-mercy-glow]");
            expect(glow()?.hasAttribute("data-on")).toBe(false);

            fireEvent.click(screen.getByRole("radio", { name: /^No mercy/i }));

            expect(glow()?.hasAttribute("data-on")).toBe(true);
            expect(screen.getByRole("button", { name: "Start No Mercy" })).toBeTruthy();
        });

        it("shows the chosen mode's best and remembers the choice", () => {
            const { container } = renderPage([
                record({ digits: 234, endPos: 234 }),
                record({ mode: "noMercy", digits: 120, endPos: 120 }),
            ]);

            expect(stats(container)).toContain("234");

            fireEvent.click(screen.getByRole("radio", { name: /^No mercy/i }));

            expect(stats(container)).toContain("120");
            expect(stats(container)).not.toContain("234");
            expect(localStorage.getItem("spidrun:rankedMode")).toBe("noMercy");
        });

        it("ticks Ranked's today when a No mercy run met the target", () => {
            const { container } = renderWithAppState(
                () => <Ranked clock={createFakeClock(0)} feedback={stubFeedback()} />,
                {
                    now: new Date(2026, 11, 10, 12),
                    runs: [
                        record({ digits: 3, endPos: 3, localDay: "2026-12-09", createdAt: 1 }),
                        record({ mode: "noMercy", digits: 5, endPos: 5 }),
                    ],
                },
            );

            expect(stats(container)).toContain("Today5");
            expect(container.querySelector("[data-ranked-stats] svg")).not.toBeNull();
        });

        it("says so when a mode has no runs yet", () => {
            const { container } = renderPage([record({ digits: 234, endPos: 234 })]);

            fireEvent.click(screen.getByRole("radio", { name: /^No mercy/i }));

            expect(stats(container)).toContain("No runs yet");
            expect(container.querySelector("[data-ranked-recent]")).toBeNull();
        });

        it("lists the chosen mode's last five runs, newest first", () => {
            const runs = [1, 2, 3, 4, 5, 6].map((i) =>
                record({ digits: 10 * i, endPos: 10 * i, localDay: `2026-12-0${i}`, createdAt: i }),
            );
            const { container } = renderPage([
                ...runs,
                record({ mode: "noMercy", digits: 999, endPos: 999 }),
            ]);
            const rows = [...container.querySelectorAll("[data-ranked-recent] li")].map(
                (li) => li.textContent,
            );

            expect(rows).toHaveLength(5);
            expect(rows[0]).toContain("6 Dec");
            expect(rows[0]).toContain("60 digits");
            expect(rows.join()).not.toContain("999");
        });
    });
});
