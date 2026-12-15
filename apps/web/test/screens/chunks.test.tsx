import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, screen } from "@solidjs/testing-library";
import {
    createPiDigits,
    DEFAULT_BREAKS,
    formatChunkLayout,
    type Profile,
    type RunRecord,
} from "@spidrun/core";
import piText from "@spidrun/core/data/pi-100k.txt?raw";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../../src/App";
import type { Feedback } from "../../src/lib/feedback";
import Review from "../../src/screens/Review";
import { createFakeClock } from "../support/fakeClock";
import { quitRun } from "../support/quitRun";
import { renderWithAppState } from "../support/testAppState";

afterEach(() => {
    cleanup();
    localStorage.removeItem("spidrun:fold:chunk-layout");
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

const pi = createPiDigits(piText.trim());
const NOW = new Date(2026, 11, 11, 12);

function run(overrides: Partial<RunRecord> = {}): RunRecord {
    return {
        mode: "learn",
        inputStyle: "classic",
        startDigit: 1,
        endPos: 100,
        digits: 100,
        livesLeft: null,
        durationMs: 60_000,
        splits: [],
        mistakes: [],
        chunkTarget: 1,
        threshold: null,
        challengePassed: null,
        localDay: "2026-12-11",
        createdAt: NOW.getTime(),
        ...overrides,
    };
}

const press = (digit: number | string): boolean =>
    fireEvent.pointerDown(screen.getByRole("button", { name: String(digit) }), {
        button: 0,
        pointerType: "touch",
    });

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

function renderRoute(path: string, overrides: Parameters<typeof renderWithAppState>[1] = {}) {
    const history = createMemoryHistory();
    history.set({ value: path, replace: true });
    const clock = createFakeClock(NOW.getTime());
    const feedback = stubFeedback();

    const rendered = renderWithAppState(
        () => (
            <App
                clock={clock}
                feedback={feedback}
                router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>}
            />
        ),
        { now: NOW, ...overrides },
    );

    return { ...rendered, clock, feedback };
}

describe("ChunkMap", () => {
    const tilesOf = (container: HTMLElement) => [...container.querySelectorAll("[data-chunk]")];
    const mastering = () => [0, 1, 2].map((i) => run({ createdAt: NOW.getTime() + i }));

    it("shows chunk 1 mastered and highlights the frontier tile", () => {
        const { container } = renderRoute("/chunks", {
            now: NOW,
            runs: mastering(),
        });
        const tiles = tilesOf(container);

        expect(tiles.map((t) => t.getAttribute("data-chunk"))).toEqual([
            "1",
            "2",
            "3",
            "4",
            "5",
            "6",
            "7",
            "8",
            "9",
            "10",
        ]);
        expect(tiles[0]?.getAttribute("data-state")).toBe("mastered");
        expect(tiles[0]?.getAttribute("aria-label")).toBe("Chunk 1, complete");
        expect(tiles[0]?.getAttribute("href")).toBe("/chunks/1");
        expect(tiles[1]?.querySelector("[data-percent]")?.getAttribute("data-percent")).toBe("0");
        expect(tiles[1]?.hasAttribute("data-frontier")).toBe(true);
        expect(tiles[0]?.hasAttribute("data-frontier")).toBe(false);
        expect(screen.getByText("1 of 10 mastered")).toBeTruthy();
    });

    it("fades chunks that have not been started", () => {
        const { container } = renderRoute("/chunks", { now: NOW, runs: [run({ mistakes: [5] })] });
        const tiles = tilesOf(container);

        expect(tiles[0]?.getAttribute("data-state")).toBe("progress");
        expect(tiles[1]?.getAttribute("data-state")).toBe("new");
    });

    it("shows a passed legendary chunk as legendary", () => {
        const legendary = run({
            mode: "legendary",
            livesLeft: 1,
            durationMs: 40_000,
            createdAt: NOW.getTime() + 9,
        });
        const { container } = renderRoute("/chunks", { now: NOW, runs: [...mastering(), legendary] });

        expect(tilesOf(container)[0]?.getAttribute("data-state")).toBe("legendary");
        expect(
            screen.getByRole("link", { name: "Chunk 1, Legendary" }).querySelector("[data-legendary-trophy]"),
        ).toBeTruthy();
        expect(screen.getByText("1 of 10 mastered")).toBeTruthy();
    });

    it("keeps a legacy unlocked page available without using it as the frontier", () => {
        const { container } = renderRoute("/chunks", { now: NOW, profile: { frontier: 12 } });

        expect(screen.getByRole("heading", { name: "Digits 1–1,000" })).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Next page" }));
        expect(screen.getByRole("heading", { name: "Digits 1,001–2,000" })).toBeTruthy();
        expect(tilesOf(container)[0]?.getAttribute("data-chunk")).toBe("11");
        expect((screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement).disabled).toBe(true);
        expect(screen.getByText(/reach 2,001 digits in Ranked to unlock/)).toBeTruthy();
    });

    it("moves back a page and can't go before page 1", () => {
        const { container } = renderRoute("/chunks", { now: NOW, profile: { frontier: 12 } });

        fireEvent.click(screen.getByRole("button", { name: "Next page" }));
        fireEvent.click(screen.getByRole("button", { name: "Previous page" }));

        expect(screen.getByRole("heading", { name: "Digits 1–1,000" })).toBeTruthy();
        expect(tilesOf(container)[0]?.getAttribute("data-chunk")).toBe("1");
        expect((screen.getByRole("button", { name: "Previous page" }) as HTMLButtonElement).disabled).toBe(
            true,
        );

        fireEvent.click(screen.getByRole("button", { name: "Next page" }));

        expect(tilesOf(container)[0]?.getAttribute("data-chunk")).toBe("11");
    });

    it("swipes between pages, but not past a locked one or on a scroll", () => {
        const { container } = renderRoute("/chunks", { now: NOW, profile: { frontier: 12 } });
        const swipe = (dx: number, dy = 0) => {
            const path = container.querySelector("ol") as Element;
            fireEvent.pointerDown(path, { clientX: 200, clientY: 300, pointerType: "touch" });
            fireEvent.pointerUp(path, { clientX: 200 + dx, clientY: 300 + dy, pointerType: "touch" });
        };

        swipe(-90);
        swipe(90);
        expect(screen.getByRole("heading", { name: "Digits 1–1,000" })).toBeTruthy();

        swipe(-60, 200);
        expect(screen.getByRole("heading", { name: "Digits 1–1,000" })).toBeTruthy();

        swipe(-90);
        expect(screen.getByRole("heading", { name: "Digits 1,001–2,000" })).toBeTruthy();

        swipe(-90);
        expect(screen.getByRole("heading", { name: "Digits 1,001–2,000" })).toBeTruthy();
    });

    it("a ranked best past 1,000 digits opens page 2", () => {
        const ranked = run({ mode: "ranked", chunkTarget: null, endPos: 1500, digits: 1500, livesLeft: 0 });
        const { container } = renderRoute("/chunks", { now: NOW, runs: [ranked] });

        fireEvent.click(screen.getByRole("button", { name: "Next page" }));

        expect(tilesOf(container)[0]?.getAttribute("data-chunk")).toBe("11");
        expect(screen.getByText(/reach 2,001 digits in Ranked to unlock/)).toBeTruthy();
    });

    it("derives the frontier from completed chunks and offers no manual control", () => {
        renderRoute("/chunks/2", { runs: mastering(), profile: { frontier: 9 } });

        expect(screen.getByText("Current chunk")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Set as frontier" })).toBeNull();
    });

    it("opens the next page when the frontier crosses a page boundary", () => {
        const runs = Array.from({ length: 30 }, (_, i) => {
            const chunk = Math.floor(i / 3) + 1;
            return run({
                chunkTarget: chunk,
                startDigit: chunk * 100 - 99,
                endPos: chunk * 100,
                createdAt: i,
            });
        });
        renderRoute("/chunks", { runs });

        expect(screen.getByRole("heading", { name: "Digits 1,001–2,000" })).toBeTruthy();
        expect(screen.getByRole("link", { name: /Chunk 11.*Current chunk/ })).toBeTruthy();
    });
});

describe("ChunkDetail layout", () => {
    const text = formatChunkLayout(pi.slice(101, 200), { breaks: DEFAULT_BREAKS, sections: [] });
    const previous = { breaks: DEFAULT_BREAKS, sections: [], changedAt: 5 };
    const layoutBox = (): HTMLTextAreaElement => document.querySelector("textarea") as HTMLTextAreaElement;
    const save = (): boolean => fireEvent.click(screen.getByRole("button", { name: "Save layout" }));
    const edit = (value: string): boolean => fireEvent.input(layoutBox(), { target: { value } });

    it("prefills the layout text", async () => {
        renderRoute("/chunks/2");
        fireEvent.click(await screen.findByRole("button", { name: "Edit group layout" }));

        expect(layoutBox().value).toBe(text);
    });

    it("shows the error and saves nothing when a digit is added", async () => {
        const { updateProfile } = renderRoute("/chunks/2");
        fireEvent.click(await screen.findByRole("button", { name: "Edit group layout" }));
        edit(`${text}7`);
        save();

        expect(screen.getByRole("alert").textContent).toContain("exactly this chunk's digits");
        expect(updateProfile).not.toHaveBeenCalled();
    });

    it("keeps changedAt when only the sections changed", async () => {
        const { updateProfile } = renderRoute("/chunks/2", { profile: { layouts: { "2": previous } } });
        fireEvent.click(await screen.findByRole("button", { name: "Edit group layout" }));
        edit(text.replace(" ", "\n"));
        save();

        expect(updateProfile).toHaveBeenCalledWith({
            layouts: { "2": { breaks: DEFAULT_BREAKS, sections: [10], changedAt: 5 } },
        });
    });

    it("moves changedAt when the groups changed", async () => {
        const { updateProfile } = renderRoute("/chunks/2", { profile: { layouts: { "2": previous } } });
        fireEvent.click(await screen.findByRole("button", { name: "Edit group layout" }));
        edit(text.replace(" ", ""));
        save();

        const patch: Partial<Profile> = updateProfile.mock.calls[0]?.[0] ?? {};
        const saved = patch.layouts?.["2"];

        expect(saved?.breaks).toEqual(DEFAULT_BREAKS.slice(1));
        expect(saved?.changedAt).toBeGreaterThan(5);
    });
});

describe("ChunkDetail drills", () => {
    it("recommends a section lesson starting with its first group", async () => {
        renderRoute("/chunks/1", {
            profile: { layouts: { "1": { breaks: [10, 20], sections: [20], changedAt: 0 } } },
        });
        fireEvent.click(await screen.findByRole("button", { name: "Learn digits 1–20" }));

        expect(screen.getByText("Digits 1–10")).toBeTruthy();
        expect(screen.getByText("Step 1 of 4")).toBeTruthy();
    });

    it("offers the next chunk when a completed drill moves the frontier", async () => {
        const runs = [0, 1].map((createdAt) => run({ createdAt }));
        const { saveRun, setRuns } = renderRoute("/chunks/1", { runs });
        saveRun.mockImplementation((record) => setRuns((previous) => [...previous, record]));

        fireEvent.click(await screen.findByRole("button", { name: "Whole chunk" }));
        for (let pos = 1; pos <= 100; pos++) {
            press(pi.at(pos));
        }

        expect(screen.getByText("Chunk complete")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Go to chunk 2" }));
        expect(await screen.findByRole("heading", { name: "Chunk 2" })).toBeTruthy();
        expect(screen.getByText("Current chunk")).toBeTruthy();
    });

    it("titles each section by its range, with its actions beside the heading", async () => {
        renderRoute("/chunks/2", {
            profile: { layouts: { "2": { breaks: [3, 6, 10], sections: [10], changedAt: 0 } } },
        });

        expect(await screen.findByRole("heading", { name: "Digits 101–110" })).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Digits 111–200" })).toBeTruthy();
    });

    it("makes each group a tile with its pattern and range", async () => {
        renderRoute("/chunks/2");
        const tile = await screen.findByRole("button", { name: /^Drill group 111 to 120,/ });

        expect(tile.querySelector("svg")).not.toBeNull();
        expect(tile.textContent).toContain("111–120");
    });

    it("shows each group's clean passes toward mastery", async () => {
        const drill = (createdAt: number): RunRecord => ({
            mode: "learn",
            inputStyle: "classic",
            startDigit: 111,
            endPos: 120,
            digits: 10,
            livesLeft: 3,
            durationMs: 10_000,
            splits: [],
            mistakes: [],
            chunkTarget: 2,
            threshold: 1,
            challengePassed: null,
            localDay: "2026-12-11",
            createdAt,
        });
        renderRoute("/chunks/2", { runs: [drill(1), drill(2)] });

        const passes = (name: string) =>
            screen
                .getByRole("button", { name: new RegExp(`^Drill group ${name}`) })
                .querySelector("[data-passes]");

        expect(
            (await screen.findByRole("button", { name: /^Drill group 111 to 120/ })).textContent,
        ).toContain("2 of 3");
        expect(passes("121 to 130")?.textContent).toBe("0 of 3");
    });

    it("starts a group drill at the group's first digit for this chunk", async () => {
        const { saveRun, container } = renderRoute("/chunks/2");
        fireEvent.click(await screen.findByRole("button", { name: /^Drill group 111 to 120,/ }));
        press(pi.at(111));

        expect(container.querySelector("[data-pos]")?.getAttribute("data-pos")).toBe("111");

        quitRun();

        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "learn", startDigit: 111, chunkTarget: 2 });
    });

    it("starts the run-up 20 digits before the chunk", async () => {
        const { saveRun } = renderRoute("/chunks/2");
        fireEvent.click(await screen.findByRole("button", { name: "Run-up" }));
        press(pi.at(81));
        quitRun();

        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ startDigit: 81, chunkTarget: 2 });
    });

    it("shows the 40 digits before the run-up faded, as context", async () => {
        const { container } = renderRoute("/chunks/2");
        fireEvent.click(await screen.findByRole("button", { name: "Run-up" }));

        const context = [...container.querySelectorAll("[data-context]")];

        expect(context.map((cell) => Number(cell.getAttribute("data-context")))).toEqual(
            Array.from({ length: 40 }, (_, i) => 41 + i),
        );
        expect(context[0]?.textContent).toBe(String(pi.at(41)));
    });

    it("has no run-up on the first chunk", async () => {
        renderRoute("/chunks/1");
        await screen.findByRole("button", { name: "Whole chunk" });

        expect(screen.queryByRole("button", { name: "Run-up" })).toBeNull();
    });

    it("shows a finish screen after the whole chunk, then goes back to the chunk", async () => {
        const { saveRun, container } = renderRoute("/chunks/2");
        fireEvent.click(await screen.findByRole("button", { name: "Whole chunk" }));

        for (let pos = 101; pos <= 200; pos++) {
            press(pi.at(pos));
        }

        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("heading", { name: "Digits 101–200 done" })).toBeTruthy();
        expect(container.querySelector('[data-result="digits"]')?.textContent).toBe("100");
        expect(container.querySelector('[data-result="accuracy"]')?.textContent).toBe("100%");
        expect(screen.getByText("+100 XP")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Continue" }));

        expect(await screen.findByRole("button", { name: "Whole chunk" })).toBeTruthy();
    });

    it("lets the first tap on Continue work, with no reveal to sit through", async () => {
        vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
        renderRoute("/chunks/2");
        fireEvent.click(await screen.findByRole("button", { name: "Whole chunk" }));

        for (let pos = 101; pos <= 200; pos++) {
            press(pi.at(pos));
        }

        fireEvent.click(screen.getByRole("button", { name: "Continue" }));

        expect(screen.getByRole("button", { name: "Whole chunk" })).toBeTruthy();
    });

    it("drills the same range again from its finish screen", async () => {
        renderRoute("/chunks/2");
        fireEvent.click(await screen.findByRole("button", { name: "Whole chunk" }));

        for (let pos = 101; pos <= 200; pos++) {
            press(pi.at(pos));
        }

        fireEvent.click(screen.getByRole("button", { name: "Again" }));

        expect(screen.getByRole("button", { name: "Quit" })).toBeTruthy();
    });

    it("drills the whole chunk and a section", async () => {
        const { saveRun } = renderRoute("/chunks/3", {
            profile: { layouts: { "3": { breaks: [10, 50], sections: [50], changedAt: 0 } } },
        });
        fireEvent.click(await screen.findByRole("button", { name: "Drill section 251 to 300" }));
        press(pi.at(251));
        quitRun();

        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ startDigit: 251, chunkTarget: 3 });
    });
});

describe("ChunkDetail legendary", () => {
    const masteredChunk1 = () => [0, 1, 2].map((i) => run({ createdAt: NOW.getTime() + i }));
    const legendaryButton = () => screen.queryByRole("button", { name: "Start Legendary" });
    const typeChunk1 = (to: number) => {
        for (let pos = 1; pos <= to; pos++) {
            press(pi.at(pos));
        }
    };

    it("is offered only once the chunk is mastered", async () => {
        renderRoute("/chunks/1");
        await screen.findByRole("button", { name: "Whole chunk" });

        expect(legendaryButton()).toBeNull();

        cleanup();
        renderRoute("/chunks/1", { runs: masteredChunk1() });

        expect(await screen.findByRole("button", { name: "Start Legendary" })).toBeTruthy();
        expect(screen.getByText("Type all 100 digits in 50 seconds with no mistakes.")).toBeTruthy();
        expect(screen.getByText("300 points · Bronze")).toBeTruthy();
        expect(screen.getByRole("progressbar", { name: "Progress toward Silver" })).toBeTruthy();
    });

    it("stays open for a legendary chunk whose groups changed", async () => {
        const pass = run({ mode: "legendary", livesLeft: 1, durationMs: 40_000 });
        renderRoute("/chunks/1", {
            runs: [pass],
            profile: { layouts: { "1": { breaks: [50], sections: [], changedAt: NOW.getTime() + 1 } } },
        });

        expect(await screen.findByRole("button", { name: "Replay Legendary" })).toBeTruthy();
        expect(screen.getByText("Legendary", { selector: "[data-legendary]" })).toBeTruthy();
        expect(screen.getByText("Trophy earned · Best time 40.0 s")).toBeTruthy();
    });

    it("runs the chunk with one life and no hints, and passes on all 100 digits", async () => {
        const { saveRun, container, clock } = renderRoute("/chunks/1", {
            runs: masteredChunk1(),
            profile: { hintDelaySec: 1 },
        });
        fireEvent.click(await screen.findByRole("button", { name: "Start Legendary" }));
        press(pi.at(1));
        clock.advance(3000);

        expect(container.querySelector("[data-hint]")).toBeNull();

        for (let pos = 2; pos <= 100; pos++) {
            press(pi.at(pos));
        }

        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({
            mode: "legendary",
            startDigit: 1,
            digits: 100,
            chunkTarget: 1,
            mistakes: [],
        });
        expect(screen.getByRole("heading", { name: "Legendary!" })).toBeTruthy();
        expect(screen.getByText("All 100 digits in 3.0 s")).toBeTruthy();
        expect(screen.getByText("+100 XP")).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Legendary!" }).closest("[data-passed]")).not.toBeNull();
    });

    it("rings each streak tier once, not over a milestone, and the bright chime on a pass", async () => {
        const { feedback } = renderRoute("/chunks/1", { runs: masteredChunk1() });
        fireEvent.click(await screen.findByRole("button", { name: "Start Legendary" }));
        typeChunk1(100);

        // Digit 100 is also a milestone, whose sound plays instead of the streak tone.
        expect(vi.mocked(feedback.streak).mock.calls.map(([tier]) => tier)).toEqual([25, 50]);
        expect(feedback.milestone).toHaveBeenCalledWith(100);
        expect(feedback.runEnded).toHaveBeenCalledWith("best");
    });

    it("ends at the first wrong digit", async () => {
        renderRoute("/chunks/1", { runs: masteredChunk1() });
        fireEvent.click(await screen.findByRole("button", { name: "Start Legendary" }));
        typeChunk1(4);
        press((pi.at(5) + 1) % 10);

        expect(screen.getByRole("heading", { name: "Not this time" })).toBeTruthy();
        expect(screen.getByText("Wrong digit at 5 of 100")).toBeTruthy();
    });

    it("sounds a low tone once a failed attempt's count lands", async () => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
        vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
        const { feedback } = renderRoute("/chunks/1", { runs: masteredChunk1() });
        fireEvent.click(await screen.findByRole("button", { name: "Start Legendary" }));
        typeChunk1(4);
        press((pi.at(5) + 1) % 10);

        expect(feedback.lifeLost).not.toHaveBeenCalled();

        vi.advanceTimersByTime(3000);

        expect(feedback.lifeLost).toHaveBeenCalledTimes(1);
        expect(feedback.fanfare).not.toHaveBeenCalled();
    });

    it("ends out of time 50 seconds after the first digit", async () => {
        const { clock } = renderRoute("/chunks/1", { runs: masteredChunk1() });
        fireEvent.click(await screen.findByRole("button", { name: "Start Legendary" }));
        typeChunk1(10);
        clock.advance(50_000);

        expect(screen.getByRole("heading", { name: "Out of time" })).toBeTruthy();
        expect(screen.getByText("10 of 100 in 50 s")).toBeTruthy();
    });

    it("tries again from the outcome", async () => {
        const { container } = renderRoute("/chunks/1", { runs: masteredChunk1() });
        fireEvent.click(await screen.findByRole("button", { name: "Start Legendary" }));
        press((pi.at(1) + 1) % 10);
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(container.querySelector("[data-pos]")).toBeNull();
        expect(screen.getByRole("button", { name: "Quit" })).toBeTruthy();
    });
});

describe("Review", () => {
    const renderReview = (overrides: Parameters<typeof renderWithAppState>[1] = {}) => {
        const clock = createFakeClock(NOW.getTime());

        return renderWithAppState(() => <Review clock={clock} feedback={stubFeedback()} />, {
            now: NOW,
            ...overrides,
        });
    };

    it("starts a mixed review on opening and drills the chunks in order", () => {
        const mistakes = run({ mode: "practice", chunkTarget: null, mistakes: [150, 250, 260] });
        const { saveRun, container } = renderReview({ runs: [mistakes], profile: { frontier: 4 } });

        expect(screen.queryByRole("button", { name: /^Strategy/ })).toBeNull();
        expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Chunk 2", "Chunk 3"]);

        fireEvent.click(screen.getByRole("button", { name: "Go" }));
        press(pi.at(101));

        expect(container.querySelector("[data-pos]")?.getAttribute("data-pos")).toBe("101");

        for (let pos = 102; pos <= 200; pos++) {
            press(pi.at(pos));
        }

        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ mode: "review", chunkTarget: 2, startDigit: 101 });
        expect(screen.getByRole("button", { name: "Go" })).toBeTruthy();
        expect([...container.querySelectorAll("li[data-done]")].map((li) => li.textContent)).toEqual([
            "Chunk 2, done",
        ]);
        expect(container.querySelector('li[aria-current="step"]')?.textContent).toBe("Chunk 3");
    });

    it("shows a medal in Review without a rank change", () => {
        renderReview({
            runs: Array.from({ length: 2 }, () =>
                run({
                    mode: "practice",
                    chunkTarget: null,
                    startDigit: 101,
                    endPos: 200,
                    digits: 100,
                    mistakes: [150],
                }),
            ),
        });
        fireEvent.click(screen.getByRole("button", { name: "Go" }));
        for (let pos = 101; pos <= 200; pos++) press(pi.at(pos));
        expect(screen.getByText("Chunk 2 · Bronze")).toBeTruthy();
    });
    it("celebrates a badge earned in Review before returning to the queue", () => {
        renderReview({
            runs: [run({ mode: "practice", chunkTarget: null, digits: 1330, endPos: 1330, mistakes: [150] })],
        });
        fireEvent.click(screen.getByRole("button", { name: "Go" }));

        for (let pos = 101; pos <= 200; pos++) {
            press(pi.at(pos));
        }

        expect(screen.getByText("Rank up!")).toBeTruthy();
        expect(screen.getByRole("img", { name: "Level 10 badge" })).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByText("Review finished")).toBeTruthy();
    });

    it("points a fresh player to Learn until there is review material", () => {
        renderReview();

        expect(screen.getByRole("link", { name: "Learn" }).getAttribute("href")).toBe("/chunks");
        expect(screen.queryByRole("button", { name: "Go" })).toBeNull();
    });
});

describe("Lessons", () => {
    const layout = { "2": { breaks: [3, 6, 10], sections: [10], changedAt: 0 } };
    const lit = (container: HTMLElement) =>
        container.querySelectorAll("[data-lesson-overlay] [data-lit]").length;
    const typeFrom = (from: number, to: number) => {
        for (let pos = from; pos <= to; pos++) {
            press(pi.at(pos));
        }
    };
    const watchAll = (clock: ReturnType<typeof renderRoute>["clock"]) => clock.advance(3_000);

    it("offers a lesson for each section, and a chunk lesson when there are several", async () => {
        renderRoute("/chunks/2", { profile: { layouts: layout } });

        expect(await screen.findByRole("button", { name: "Lesson for digits 101 to 110" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Lesson for digits 111 to 200" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Chunk lesson" })).toBeTruthy();

        cleanup();
        renderRoute("/chunks/2");

        expect(await screen.findByRole("button", { name: "Lesson for digits 101 to 200" })).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Chunk lesson" })).toBeNull();
    });

    it("lights the piece's keys one by one, then takes input", async () => {
        vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
        const { container, clock } = renderRoute("/chunks/2", { profile: { layouts: layout } });
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 110" }));

        expect(lit(container)).toBe(1);

        clock.advance(600);

        expect(lit(container)).toBe(2);

        watchAll(clock);
        press(pi.at(101));

        expect(container.querySelector("[data-pos]")?.getAttribute("data-pos")).toBe("101");
    });

    it("puts the digits in the big box and the instruction under the title", async () => {
        const { container } = renderRoute("/chunks/2", { profile: { layouts: layout } });
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 110" }));
        const lesson = container.querySelector("[data-lesson-run]");

        expect(lesson?.children[1]?.hasAttribute("data-digit-list")).toBe(true);
        expect(lesson?.children[0]?.textContent).toContain("Watch the pattern");
    });

    it("names the active range, exposes the preview and shows the first clean pass", async () => {
        const { clock } = renderRoute("/chunks/2", { profile: { layouts: layout } });
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 110" }));

        expect(screen.getByText("Digits 101–103")).toBeTruthy();
        expect(screen.getByText(`Preview: ${pi.slice(101, 103).split("").join(" ")}`)).toBeTruthy();

        watchAll(clock);
        typeFrom(101, 103);

        expect(screen.getByText("1 of 2 clean passes")).toBeTruthy();
        expect(screen.queryByText(/^Preview:/)).toBeNull();
    });

    it("asks before leaving a lesson", async () => {
        renderRoute("/chunks/2", { profile: { layouts: layout } });
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 110" }));
        fireEvent.click(screen.getByRole("button", { name: "Quit" }));

        expect(screen.getByRole("dialog", { name: "Leave the lesson?" })).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Keep going" }));

        expect(screen.getByText(/Step 1 of/)).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Quit" }));
        fireEvent.click(screen.getByRole("button", { name: "Leave lesson" }));

        expect(await screen.findByRole("button", { name: "Whole chunk" })).toBeTruthy();
    });

    it("restarts a lesson from its first step", async () => {
        renderRoute("/chunks/2", { profile: { layouts: layout } });
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 110" }));
        fireEvent.click(screen.getByRole("button", { name: "Quit" }));
        fireEvent.click(screen.getByRole("button", { name: "Restart" }));

        expect(screen.queryByRole("dialog")).toBeNull();
        expect(screen.getByText(/Step 1 of/)).toBeTruthy();
    });

    it("shows the whole path at once with reduced motion", async () => {
        const { container } = renderRoute("/chunks/2", { profile: { layouts: layout } });
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 110" }));

        expect(lit(container)).toBe(3);
    });

    it("moves to the next piece after two clean attempts, and replays after a wrong digit", async () => {
        const { container, clock } = renderRoute("/chunks/2", { profile: { layouts: layout } });
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 110" }));
        watchAll(clock);
        typeFrom(101, 103);
        typeFrom(101, 103);

        expect(screen.getByText("Step 2 of 6")).toBeTruthy();

        watchAll(clock);
        vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
        press((pi.at(104) + 1) % 10);

        expect(lit(container)).toBe(1);
        expect(container.querySelector("[data-lesson-overlay]")?.getAttribute("data-from")).toBe("104");
    });

    it("finishes, saves a lesson record and goes back to the chunk", async () => {
        const { clock, saveRun } = renderRoute("/chunks/2", {
            profile: { layouts: { "2": { breaks: [3], sections: [3], changedAt: 0 } } },
        });
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 103" }));
        watchAll(clock);
        typeFrom(101, 103);
        typeFrom(101, 103);
        typeFrom(101, 103);
        typeFrom(101, 103);

        expect(screen.getByRole("heading", { name: "Lesson complete" })).toBeTruthy();
        expect(screen.getByText("Practiced digits 101–103")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Drill digits 101 to 103" })).toBeTruthy();
        // A lesson counts as one pass over its digits.
        expect(screen.getByText("+3 XP")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Continue" }));

        expect(await screen.findByRole("button", { name: "Whole chunk" })).toBeTruthy();
        expect(saveRun).toHaveBeenCalledTimes(1);
        expect(saveRun.mock.calls[0]?.[0]).toMatchObject({
            mode: "lesson",
            startDigit: 101,
            endPos: 103,
            digits: 12,
            chunkTarget: 2,
        });
    });

    it("draws nothing from memory, even after a wrong digit's replay", async () => {
        const { container, clock } = renderRoute("/chunks/2", {
            profile: { layouts: { "2": { breaks: [3], sections: [3], changedAt: 0 } } },
        });
        const overlay = () => container.querySelector("[data-lesson-overlay]");
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 103" }));
        watchAll(clock);
        typeFrom(101, 103);
        typeFrom(101, 103);

        expect(screen.getByText("From memory")).toBeTruthy();
        expect(overlay()).toBeNull();

        press((pi.at(101) + 1) % 10);

        expect(overlay()).not.toBeNull();

        watchAll(clock);

        expect(overlay()).toBeNull();
    });

    it("draws the whole piece again after a stall's replay", async () => {
        const { container, clock } = renderRoute("/chunks/2", { profile: { layouts: layout } });
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 110" }));
        watchAll(clock);
        press(pi.at(101));
        clock.advance(8100);

        expect(container.querySelector("[data-lesson-overlay]")?.getAttribute("data-from")).toBe("102");

        watchAll(clock);

        expect(container.querySelector("[data-lesson-overlay]")?.getAttribute("data-from")).toBe("101");
    });

    it("quits back to the chunk page", async () => {
        renderRoute("/chunks/2", { profile: { layouts: layout } });
        fireEvent.click(await screen.findByRole("button", { name: "Lesson for digits 101 to 110" }));
        quitRun();

        expect(await screen.findByRole("button", { name: "Whole chunk" })).toBeTruthy();
    });
});
