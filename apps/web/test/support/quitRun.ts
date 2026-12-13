import { fireEvent, screen } from "@solidjs/testing-library";

const CONFIRM = /^(End run|Leave lesson)$/;

/** Confirms the end if a question is open; a run that had not started ends without one. */
function confirmEnd(): void {
    const end = screen.queryByRole("button", { name: CONFIRM });

    if (end !== null) {
        fireEvent.click(end);
    }
}

/** Quits the run on screen, confirming the end if asked. */
export function quitRun(): void {
    fireEvent.click(screen.getByRole("button", { name: "Quit" }));
    confirmEnd();
}

/** Escape asks; a second Escape would close the question, so confirm with the button. */
export function escapeRun(): void {
    fireEvent.keyDown(window, { key: "Escape" });
    confirmEnd();
}
