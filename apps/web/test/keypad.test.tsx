import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { keypadGrid, mulberry32, scrambledGrid } from "@spidrun/core";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import Keypad, { useKeyboardInput } from "../src/components/Keypad/Keypad";

const touch = { button: 0, pointerType: "touch" };

afterEach(cleanup);

const column = (name: string): string =>
    (screen.getByRole("button", { name }) as HTMLElement).style.gridColumn;

describe("Keypad", () => {
    it("puts delete and confirm in the bottom row's free slots, swapped on request", () => {
        const actions = { onDigit: () => {}, onBackspace: () => {}, onSubmit: () => {} };
        render(() => <Keypad grid={keypadGrid("phone")} {...actions} />);

        expect([column("Backspace"), column("0"), column("Submit")]).toEqual(["1", "2", "3"]);

        cleanup();
        render(() => <Keypad grid={keypadGrid("phone", "left")} look={{ swapActions: true }} {...actions} />);

        expect([column("0"), column("Submit"), column("Backspace")]).toEqual(["1", "2", "3"]);
    });

    it("stretches a wide zero over the row only when the row has no actions", () => {
        render(() => (
            <Keypad grid={keypadGrid("phone", "wide")} look={{ wideZero: true }} onDigit={() => {}} />
        ));

        expect(column("0")).toBe("1 / -1");

        cleanup();
        render(() => (
            <Keypad
                grid={keypadGrid("phone", "wide")}
                look={{ wideZero: true }}
                onDigit={() => {}}
                onSubmit={() => {}}
            />
        ));

        expect(column("0")).toBe("2");
    });

    it("marks the key shape, size and hand for the styles", () => {
        const { container } = render(() => (
            <Keypad
                grid={keypadGrid("phone")}
                look={{ shape: "wide", size: "l", hand: "left" }}
                onDigit={() => {}}
            />
        ));
        const keypad = container.firstElementChild as HTMLElement;

        expect(keypad.dataset.shape).toBe("wide");
        expect(keypad.dataset.size).toBe("l");
        expect(keypad.dataset.hand).toBe("left");
    });

    it("calls onDigit on pointerdown", () => {
        const onDigit = vi.fn();
        render(() => <Keypad grid={keypadGrid("phone")} onDigit={onDigit} />);

        fireEvent.pointerDown(screen.getByRole("button", { name: "5" }), touch);

        expect(onDigit).toHaveBeenCalledWith(5);
    });

    it("ignores a pointer click, which follows the pointerdown that already fired", () => {
        const onDigit = vi.fn();
        render(() => <Keypad grid={keypadGrid("phone")} onDigit={onDigit} />);

        fireEvent.click(screen.getByRole("button", { name: "5" }), { detail: 1 });

        expect(onDigit).not.toHaveBeenCalled();
    });

    it("presses a key once on a keyboard or assistive-tech click", () => {
        const onDigit = vi.fn();
        const onSubmit = vi.fn();
        render(() => <Keypad grid={keypadGrid("phone")} onDigit={onDigit} onSubmit={onSubmit} />);

        fireEvent.click(screen.getByRole("button", { name: "5" }), { detail: 0 });
        fireEvent.click(screen.getByRole("button", { name: "Submit" }), { detail: 0 });

        expect(onDigit).toHaveBeenCalledOnce();
        expect(onDigit).toHaveBeenCalledWith(5);
        expect(onSubmit).toHaveBeenCalledOnce();
    });

    it("ignores a keyboard click when disabled", () => {
        const onDigit = vi.fn();
        render(() => <Keypad grid={keypadGrid("phone")} onDigit={onDigit} disabled />);

        fireEvent.click(screen.getByRole("button", { name: "5" }), { detail: 0 });

        expect(onDigit).not.toHaveBeenCalled();
    });

    it("places backspace and submit on the zero row", () => {
        render(() => (
            <Keypad
                grid={keypadGrid("phone")}
                onDigit={() => {}}
                onBackspace={() => {}}
                onSubmit={() => {}}
            />
        ));

        const place = (name: string): [string, string] => {
            const style = screen.getByRole("button", { name }).style;

            return [style.gridRow, style.gridColumn];
        };

        expect(place("0")).toEqual(["4", "2"]);
        expect(place("Backspace")).toEqual(["4", "1"]);
        expect(place("Submit")).toEqual(["4", "3"]);
    });

    it("leaves both bottom slots empty without backspace or submit", () => {
        render(() => <Keypad grid={keypadGrid("phone")} onDigit={() => {}} />);

        expect(screen.getAllByRole("button")).toHaveLength(10);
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

    it("marks an Escape it quit on as handled, so the Android back button stops there", () => {
        setup();

        expect(fireEvent.keyDown(window, { key: "Escape" })).toBe(false);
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
