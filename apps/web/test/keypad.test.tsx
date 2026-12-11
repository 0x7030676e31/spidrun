import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { keypadGrid, mulberry32, scrambledGrid } from "@spidrun/core";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import Keypad, { useKeyboardInput } from "../src/components/Keypad/Keypad";

const touch = { button: 0, pointerType: "touch" };

afterEach(cleanup);

describe("Keypad", () => {
    it("calls onDigit on pointerdown", () => {
        const onDigit = vi.fn();
        render(() => <Keypad grid={keypadGrid("phone")} onDigit={onDigit} />);

        fireEvent.pointerDown(screen.getByRole("button", { name: "5" }), touch);

        expect(onDigit).toHaveBeenCalledWith(5);
    });

    it("ignores a bare click", () => {
        const onDigit = vi.fn();
        render(() => <Keypad grid={keypadGrid("phone")} onDigit={onDigit} />);

        fireEvent.click(screen.getByRole("button", { name: "5" }));

        expect(onDigit).not.toHaveBeenCalled();
    });

    it("renders the calculator layout with 7 first", () => {
        render(() => <Keypad grid={keypadGrid("calculator")} onDigit={() => {}} />);

        expect(screen.getAllByRole("button")[0]?.textContent).toBe("7");
    });

    it("renders a scrambled grid in order", () => {
        const grid = scrambledGrid(mulberry32(3));
        render(() => <Keypad grid={grid} onDigit={() => {}} />);

        const shown = screen.getAllByRole("button").map((b) => b.textContent);

        expect(shown).toEqual(
            grid
                .flat()
                .filter((d) => d !== null)
                .map(String),
        );
    });

    it("ignores input when disabled", () => {
        const onDigit = vi.fn();
        render(() => <Keypad grid={keypadGrid("phone")} onDigit={onDigit} disabled />);

        fireEvent.pointerDown(screen.getByRole("button", { name: "5" }), touch);

        expect(onDigit).not.toHaveBeenCalled();
    });

    it("shows backspace and submit only when handlers are given", () => {
        const onBackspace = vi.fn();
        const onSubmit = vi.fn();
        const { unmount } = render(() => <Keypad grid={keypadGrid("phone")} onDigit={() => {}} />);

        expect(screen.queryByRole("button", { name: "Backspace" })).toBeNull();
        unmount();

        render(() => (
            <Keypad
                grid={keypadGrid("phone")}
                onDigit={() => {}}
                onBackspace={onBackspace}
                onSubmit={onSubmit}
            />
        ));
        fireEvent.pointerDown(screen.getByRole("button", { name: "Backspace" }), touch);
        fireEvent.pointerDown(screen.getByRole("button", { name: "Submit" }), touch);

        expect(onBackspace).toHaveBeenCalledOnce();
        expect(onSubmit).toHaveBeenCalledOnce();
    });

    it("marks a key pressed until pointerup", () => {
        render(() => <Keypad grid={keypadGrid("phone")} onDigit={() => {}} />);
        const key = screen.getByRole("button", { name: "5" });

        fireEvent.pointerDown(key, touch);
        expect(key.hasAttribute("data-pressed")).toBe(true);

        fireEvent.pointerUp(key, touch);
        expect(key.hasAttribute("data-pressed")).toBe(false);
    });

    it("ignores non-primary mouse buttons", () => {
        const onDigit = vi.fn();
        render(() => <Keypad grid={keypadGrid("phone")} onDigit={onDigit} />);

        fireEvent.pointerDown(screen.getByRole("button", { name: "5" }), { button: 2, pointerType: "mouse" });

        expect(onDigit).not.toHaveBeenCalled();
    });
});

describe("useKeyboardInput", () => {
    function setup(enabled = true) {
        const handlers = { digit: vi.fn(), backspace: vi.fn(), submit: vi.fn(), quit: vi.fn() };
        const [on, setOn] = createSignal(enabled);
        const view = render(() => {
            useKeyboardInput(handlers, on);
            return <input data-testid="field" />;
        });

        return { handlers, setOn, view };
    }

    it("routes digit, Backspace, Enter and Escape", () => {
        const { handlers } = setup();

        fireEvent.keyDown(window, { key: "7" });
        fireEvent.keyDown(window, { key: "Backspace" });
        fireEvent.keyDown(window, { key: "Enter" });
        fireEvent.keyDown(window, { key: "Escape" });

        expect(handlers.digit).toHaveBeenCalledWith(7);
        expect(handlers.backspace).toHaveBeenCalledOnce();
        expect(handlers.submit).toHaveBeenCalledOnce();
        expect(handlers.quit).toHaveBeenCalledOnce();
    });

    it("ignores modified keys, repeats and text fields", () => {
        const { handlers } = setup();

        fireEvent.keyDown(window, { key: "7", ctrlKey: true });
        fireEvent.keyDown(window, { key: "7", metaKey: true });
        fireEvent.keyDown(window, { key: "7", repeat: true });
        fireEvent.keyDown(screen.getByTestId("field"), { key: "7" });

        expect(handlers.digit).not.toHaveBeenCalled();
    });

    it("does nothing when disabled and stops after cleanup", () => {
        const { handlers, setOn, view } = setup(false);

        fireEvent.keyDown(window, { key: "7" });
        expect(handlers.digit).not.toHaveBeenCalled();

        setOn(true);
        view.unmount();
        fireEvent.keyDown(window, { key: "7" });
        expect(handlers.digit).not.toHaveBeenCalled();
    });
});
