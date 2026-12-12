import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";

import Modal from "../src/components/Modal/Modal";

afterEach(cleanup);

function renderModal() {
    render(() => {
        const [open, setOpen] = createSignal(false);

        return (
            <div>
                <button type="button" onClick={() => setOpen(true)}>
                    Open
                </button>
                <Modal title="Goal" open={open()} onClose={() => setOpen(false)}>
                    <input aria-label="First" />
                    <button type="button">Last</button>
                </Modal>
            </div>
        );
    });

    const opener = screen.getByRole("button", { name: "Open" });

    opener.focus();
    fireEvent.click(opener);

    return { opener };
}

describe("Modal", () => {
    it("moves focus inside and traps Tab", () => {
        renderModal();
        const dialog = screen.getByRole("dialog", { name: "Goal" });
        const first = screen.getByLabelText("First");
        const last = screen.getByRole("button", { name: "Last" });

        expect(dialog.getAttribute("aria-modal")).toBe("true");
        expect(document.activeElement).toBe(first);

        last.focus();
        fireEvent.keyDown(dialog, { key: "Tab" });
        expect(document.activeElement).toBe(first);

        fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
        expect(document.activeElement).toBe(last);
    });

    it("Escape and the backdrop close it", () => {
        renderModal();

        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
        expect(screen.queryByRole("dialog")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Open" }));
        fireEvent.click(document.querySelector("[data-backdrop]") as HTMLElement);
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("returns focus to the opener", () => {
        const { opener } = renderModal();

        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

        expect(document.activeElement).toBe(opener);
    });

    it("locks the page scroll while open", () => {
        renderModal();
        expect(document.body.style.overflow).toBe("hidden");

        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
        expect(document.body.style.overflow).toBe("");
    });
});
