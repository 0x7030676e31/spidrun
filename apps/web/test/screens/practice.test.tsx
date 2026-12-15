import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import { createPiDigits } from "@spidrun/core";
import piText from "@spidrun/core/data/pi-100k.txt?raw";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Feedback } from "../../src/lib/feedback";
import Practice from "../../src/screens/Practice";
import { createFakeClock } from "../support/fakeClock";
import { pick, selectButton } from "../support/pick";
import { renderWithAppState } from "../support/testAppState";

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

const pi = createPiDigits(piText.trim());
const NOW = new Date(2026, 11, 11, 12);
const START_DIGIT = 3201;
const SECOND_MS = 1000;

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

const press = (digit: number | string): boolean =>
    fireEvent.pointerDown(screen.getByRole("button", { name: String(digit) }), {
        button: 0,
        pointerType: "touch",
    });

const wrongFor = (pos: number): number => (pi.at(pos) + 1) % 10;

function fill(name: string, value: string): void {
    fireEvent.input(document.querySelector(`input[name="${name}"]`) as HTMLInputElement, {
        target: { value },
    });
}

const start = (): boolean => fireEvent.click(screen.getByRole("button", { name: "Start" }));

function renderPractice(overrides: Parameters<typeof renderWithAppState>[1] = {}) {
    const clock = createFakeClock(NOW.getTime());
    const feedback = stubFeedback();

    return {
        clock,
        feedback,
        ...renderWithAppState(() => <Practice clock={clock} feedback={feedback} />, {
            now: NOW,
            ...overrides,
        }),
    };
}

const keypadOrder = (): string[] =>
    screen
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label") ?? "")
        .filter((label) => /^\d$/.test(label));

describe("Practice setup", () => {
    it("starts at the chosen digit", () => {
        const { container } = renderPractice();
        fill("start", String(START_DIGIT));
        start();

        expect(container.querySelector("[data-pos]")).toBeNull();

        press(pi.at(START_DIGIT));

        expect(container.querySelector("[data-pos]")?.getAttribute("data-pos")).toBe(String(START_DIGIT));
    });

    it("disables Start and explains when the start digit is out of range", () => {
        renderPractice();
        fill("start", "0");

        expect((screen.getByRole("button", { name: "Start" }) as HTMLButtonElement).disabled).toBe(true);
        expect(screen.getByRole("alert")).toBeTruthy();
    });

    it("disables Start when the end digit is before the start digit", () => {
        renderPractice();
        fill("start", "50");
        fill("end", "40");

        expect((screen.getByRole("button", { name: "Start" }) as HTMLButtonElement).disabled).toBe(true);
    });

    it("defaults the options from the profile and never writes them back", () => {
        const { updateProfile } = renderPractice({ profile: { hintDelaySec: 4, scramble: "perRun" } });

        expect((document.querySelector('input[name="hint"]') as HTMLInputElement).value).toBe("4");
        expect(selectButton("Scramble").textContent).toBe("Once per run");

        pick("Scramble", "Off");
        fill("hint", "");
        start();

        expect(updateProfile).not.toHaveBeenCalled();
    });

    it("ends and saves a practice record at the end digit", () => {
        const { saveRun } = renderPractice();
        fill("start", "1");
        fill("end", "3");
        start();

        for (const pos of [1, 2, 3]) {
            press(pi.at(pos));
        }

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "practice", startDigit: 1, digits: 3 });
        expect(screen.getByText("+3 XP")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(screen.getByRole("button", { name: "Quit" })).toBeTruthy();
        expect(saveRun).toHaveBeenCalledTimes(1);
    });
});

describe("Practice summary", () => {
    it("counts the digits up without ticking", () => {
        vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
        const { feedback } = renderPractice();
        fill("start", "1");
        fill("end", "3");
        start();

        for (const pos of [1, 2, 3]) {
            press(pi.at(pos));
        }

        expect(feedback.tick).not.toHaveBeenCalled();
    });
});

describe("Practice run", () => {
    it("restarts from the question with a fresh run, saving nothing", () => {
        const { container, saveRun } = renderPractice();
        start();
        press(pi.at(1));
        press(pi.at(2));
        fireEvent.click(screen.getByRole("button", { name: "Quit" }));
        fireEvent.click(screen.getByRole("button", { name: "Restart" }));

        expect(screen.queryByRole("dialog")).toBeNull();
        expect(container.querySelector("[data-count]")?.textContent).toBe("0");

        press(pi.at(1));

        expect(container.querySelector("[data-count]")?.textContent).toBe("1");
        expect(saveRun).not.toHaveBeenCalled();
    });

    it("plays no end chime when the screen is left mid-run", () => {
        const { unmount, feedback, saveRun } = renderPractice();
        start();
        press(pi.at(1));
        unmount();

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(feedback.runEnded).not.toHaveBeenCalled();
    });

    it("flags a wrong digit and Backspace removes it", () => {
        const { container } = renderPractice();
        fill("start", String(START_DIGIT));
        start();
        press(wrongFor(START_DIGIT));

        expect(container.querySelectorAll("[data-wrong]")).toHaveLength(1);

        press("Backspace");

        expect(container.querySelectorAll("[data-wrong]")).toHaveLength(0);
        expect(container.querySelector("[data-pos]")).toBeNull();
    });

    it("keeps the options it started with when the profile changes mid-run", () => {
        const { container, updateProfile } = renderPractice();
        start();
        updateProfile({ inputStyle: "runway" });
        press(pi.at(1));

        expect(container.querySelectorAll("[data-pending]")).toHaveLength(0);
        expect(container.querySelectorAll("[data-pos]")).toHaveLength(1);
    });

    it("saves a started run when the screen is left", () => {
        const { saveRun, unmount } = renderPractice();
        start();
        press(pi.at(1));
        unmount();

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "practice", digits: 1 });
    });

    it("saves nothing when the screen is left before the first input", () => {
        const { saveRun, unmount } = renderPractice();
        start();
        unmount();

        expect(saveRun).not.toHaveBeenCalled();
    });

    it("stops its intervals when the screen is left", () => {
        const { clock, unmount } = renderPractice();
        start();
        unmount();

        expect(clock.activeIntervals()).toBe(0);
    });
});

describe("Practice hint", () => {
    const hinted = () => {
        const rendered = renderPractice();
        fill("start", String(START_DIGIT));
        fill("hint", "2");
        start();

        return rendered;
    };

    it("shows the next digit faintly after the hint delay without input, and hides it on input", () => {
        const { container, clock } = hinted();

        clock.advance(SECOND_MS);

        expect(container.querySelector("[data-hint]")).toBeNull();

        clock.advance(SECOND_MS);

        const hint = container.querySelector("[data-hint]");

        expect(hint?.textContent).toBe(String(pi.at(START_DIGIT)));
        expect(hint?.getAttribute("data-pos")).toBe(String(START_DIGIT));

        press(pi.at(START_DIGIT));

        expect(container.querySelector("[data-hint]")).toBeNull();

        clock.advance(2 * SECOND_MS);

        expect(container.querySelector("[data-hint]")?.textContent).toBe(String(pi.at(START_DIGIT + 1)));
    });

    it("shows no hint when the delay is off", () => {
        const { container, clock } = renderPractice();
        start();
        clock.advance(60 * SECOND_MS);

        expect(container.querySelector("[data-hint]")).toBeNull();
    });
});

describe("Practice scramble", () => {
    it("re-shuffles the keypad after each digit with perDigit", () => {
        renderPractice({ profile: { scramble: "perDigit" } });
        start();

        const orders = [keypadOrder()];

        for (let pos = 1; pos <= 3; pos++) {
            press(pi.at(pos));
            orders.push(keypadOrder());
        }

        for (let i = 1; i < orders.length; i++) {
            expect(orders[i]).not.toEqual(orders[i - 1]);
        }
    });

    it("re-shuffles after a wrong digit but not after Backspace", () => {
        renderPractice({ profile: { scramble: "perDigit" } });
        start();
        press(wrongFor(1));
        const afterWrong = keypadOrder();
        press("Backspace");

        expect(keypadOrder()).toEqual(afterWrong);
    });

    it("keeps one grid for the whole run with perRun", () => {
        renderPractice({ profile: { scramble: "perRun" } });
        start();

        const first = keypadOrder();

        for (let pos = 1; pos <= 3; pos++) {
            press(pi.at(pos));
        }

        expect(keypadOrder()).toEqual(first);
        expect(first).not.toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]);
    });

    it("uses the plain keypad when scramble is off", () => {
        renderPractice({ profile: { scramble: "off" } });
        start();

        expect(keypadOrder()).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]);
    });
});
