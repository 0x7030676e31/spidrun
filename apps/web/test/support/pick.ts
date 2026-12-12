import { fireEvent, screen } from "@solidjs/testing-library";

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The button of the Select labelled `label`; its accessible name is the label followed by the current option. */
export function selectButton(label: string): HTMLElement {
    return screen.getByRole("button", { name: new RegExp(`^${escapeRegExp(label)} `) });
}

/** Opens the Select labelled `label` and clicks the option named `option`. */
export function pick(label: string, option: string): void {
    fireEvent.click(selectButton(label));
    fireEvent.click(screen.getByRole("option", { name: option }));
}
