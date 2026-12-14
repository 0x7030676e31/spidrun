import { createMemoryHistory, MemoryRouter } from "@solidjs/router";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../src/App";
import Fold from "../src/components/Fold/Fold";
import type { Feedback } from "../src/lib/feedback";
import { UiFeedbackContext } from "../src/lib/uiFeedback";
import { pick } from "./support/pick";
import { renderWithAppState } from "./support/testAppState";

afterEach(() => {
    cleanup();
    localStorage.clear();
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

function renderAt(path: string, feedback: Feedback) {
    const history = createMemoryHistory();
    history.set({ value: path, replace: true });

    return renderWithAppState(() => (
        <App
            feedback={feedback}
            router={(props) => <MemoryRouter history={history}>{props.children}</MemoryRouter>}
        />
    ));
}

describe("interface sounds", () => {
    it("rises as a section opens and falls as it closes", () => {
        const feedback = stubFeedback();
        render(() => (
            <UiFeedbackContext.Provider value={feedback}>
                <Fold id="goal" title="Goal" summary="No goal yet">
                    <p>Goal details</p>
                </Fold>
            </UiFeedbackContext.Provider>
        ));

        fireEvent.click(screen.getByRole("button", { name: /Goal/ }));
        fireEvent.click(screen.getByRole("button", { name: /Goal/ }));

        expect(feedback.toggle).toHaveBeenNthCalledWith(1, true);
        expect(feedback.toggle).toHaveBeenNthCalledWith(2, false);
    });

    it("taps on a tab change, not on the tab already open", () => {
        const feedback = stubFeedback();
        renderAt("/", feedback);

        fireEvent.click(screen.getAllByRole("link", { name: "Today" })[0] as Element);
        expect(feedback.tab).not.toHaveBeenCalled();

        fireEvent.click(screen.getAllByRole("link", { name: "Stats" })[0] as Element);
        expect(feedback.tab).toHaveBeenCalledTimes(1);
    });

    it("ticks for each slider notch and each choice in a list", () => {
        const feedback = stubFeedback();
        renderAt("/settings", feedback);

        fireEvent.input(screen.getByRole("slider", { name: "Volume" }), { target: { value: "40" } });
        expect(feedback.step).toHaveBeenCalledTimes(1);

        pick("Theme", "Dark");
        expect(feedback.step).toHaveBeenCalledTimes(2);
    });
});
