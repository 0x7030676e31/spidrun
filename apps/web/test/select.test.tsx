import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import Modal from "../src/components/Modal/Modal";
import Select from "../src/components/Select/Select";
import { pick, selectButton } from "./support/pick";

afterEach(cleanup);

type Fruit = "apple" | "pear" | "plum";

const NAMES: Record<Fruit, string> = { apple: "Apple", pear: "Pear", plum: "Plum" };

function renderSelect() {
    const onChange = vi.fn();

    render(() => {
        const [value, setValue] = createSignal<Fruit>("apple");

        return (
            <div>
                <Select<Fruit>
                    label="Fruit"
                    value={value()}
                    options={["apple", "pear", "plum"]}
                    names={NAMES}
                    onChange={(fruit) => {
                        onChange(fruit);
                        setValue(fruit);
                    }}
                />
                <button type="button">Elsewhere</button>
            </div>
        );
    });

    return { onChange };
}

const key = (k: string): void => {
    fireEvent.keyDown(screen.getByRole("listbox"), { key: k });
};

describe("Select", () => {
    it("shows the current option and picks another by click", () => {
        const { onChange } = renderSelect();

        expect(selectButton("Fruit").textContent).toContain("Apple");
        expect(selectButton("Fruit").getAttribute("aria-expanded")).toBe("false");

        pick("Fruit", "Pear");

        expect(onChange).toHaveBeenCalledWith("pear");
        expect(screen.queryByRole("listbox")).toBeNull();
        expect(selectButton("Fruit").textContent).toContain("Pear");
    });

    it("moves with the arrow keys and picks with Enter", () => {
        const { onChange } = renderSelect();

        fireEvent.click(selectButton("Fruit"));
        expect(document.activeElement).toBe(screen.getByRole("listbox"));
        key("ArrowDown");
        key("ArrowDown");
        key("Enter");

        expect(onChange).toHaveBeenLastCalledWith("plum");

        fireEvent.click(selectButton("Fruit"));
        key("Home");
        key("Enter");
        expect(onChange).toHaveBeenLastCalledWith("apple");

        fireEvent.click(selectButton("Fruit"));
        key("End");
        expect(screen.getByRole("option", { name: "Plum" }).id).toBe(
            screen.getByRole("listbox").getAttribute("aria-activedescendant"),
        );
    });

    it("Escape closes and returns focus to the button", () => {
        const { onChange } = renderSelect();

        fireEvent.click(selectButton("Fruit"));
        key("ArrowDown");
        key("Escape");

        expect(screen.queryByRole("listbox")).toBeNull();
        expect(document.activeElement).toBe(selectButton("Fruit"));
        expect(onChange).not.toHaveBeenCalled();
    });

    it("Escape in an open list inside a modal closes only the list", () => {
        const onClose = vi.fn();

        render(() => (
            <Modal title="Dialog" open onClose={onClose}>
                <Select<Fruit>
                    label="Fruit"
                    value="apple"
                    options={["apple", "pear"]}
                    names={NAMES}
                    onChange={() => {}}
                />
            </Modal>
        ));
        fireEvent.click(selectButton("Fruit"));
        key("Escape");

        expect(screen.queryByRole("listbox")).toBeNull();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("a click outside closes without picking", () => {
        const { onChange } = renderSelect();

        fireEvent.click(selectButton("Fruit"));
        fireEvent.pointerDown(screen.getByRole("button", { name: "Elsewhere" }));

        expect(screen.queryByRole("listbox")).toBeNull();
        expect(onChange).not.toHaveBeenCalled();
    });

    it("Tab closes the list", () => {
        renderSelect();

        fireEvent.click(selectButton("Fruit"));
        key("Tab");

        expect(screen.queryByRole("listbox")).toBeNull();
    });

    it("opens upward when the list would run under the bottom tab bar", () => {
        renderSelect();
        const button = selectButton("Fruit");

        // Three options need 132 px; 150 px are left below, but the tab bar covers the bottom of the screen.
        vi.spyOn(button, "getBoundingClientRect").mockReturnValue({
            top: window.innerHeight - 200,
            bottom: window.innerHeight - 150,
        } as DOMRect);
        fireEvent.click(button);

        expect(screen.getByRole("listbox").hasAttribute("data-above")).toBe(true);
    });

    it("keeps the active option scrolled into view", () => {
        const scrollIntoView = vi.fn();
        Object.defineProperty(Element.prototype, "scrollIntoView", {
            value: scrollIntoView,
            configurable: true,
        });
        renderSelect();

        fireEvent.click(selectButton("Fruit"));
        key("End");

        expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "nearest" });
        expect(scrollIntoView.mock.contexts.at(-1)).toBe(screen.getByRole("option", { name: "Plum" }));

        Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    });
});
