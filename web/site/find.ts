import { findDigits } from "@spidrun/core";

import { loadPi } from "../src/lib/pi";
import { around } from "./search";

const GROUP = 10;
const count = (n: number): string => n.toLocaleString("en-US");

const form = document.querySelector<HTMLFormElement>("[data-find]");
const input = form?.querySelector("input");
const answer = form?.querySelector<HTMLElement>("[data-answer]");
const steps = [...(form?.querySelectorAll<HTMLButtonElement>("[data-step]") ?? [])];
const copy = document.querySelector<HTMLButtonElement>("[data-copy]");
const groups = [...document.querySelectorAll<HTMLElement>(".groups span")];
const shown = groups.map((group) => group.textContent).join("");

/** The text node and offset of the digit at `index`. */
function digitAt(index: number): [Node, number] | null {
    const text = groups[Math.floor(index / GROUP)]?.firstChild;

    return text ? [text, index % GROUP] : null;
}

/** Marks the match on the page and brings it into view, if the page goes that far. */
function show(position: number, length: number): void {
    for (const row of document.querySelectorAll("[data-hit]")) {
        row.removeAttribute("data-hit");
    }

    const start = digitAt(position - 1);
    const end = digitAt(position + length - 2);

    if (start === null || end === null) {
        CSS.highlights?.delete("found");
        return;
    }

    const range = new Range();
    range.setStart(start[0], start[1]);
    range.setEnd(end[0], end[1] + 1);
    start[0].parentElement?.closest("li")?.setAttribute("data-hit", "");
    CSS.highlights?.set("found", new Highlight(range));
    start[0].parentElement?.scrollIntoView({ block: "center" });
}

function startFind(form: HTMLFormElement, input: HTMLInputElement, answer: HTMLElement): void {
    let pi = "";
    let digits = "";
    let positions: number[] = [];
    let at = 0;

    const tell = (): void => {
        const position = positions[at];

        for (const button of steps) {
            button.disabled = positions.length < 2;
        }

        if (position === undefined) {
            CSS.highlights?.delete("found");
            answer.textContent = `${digits} isn't in the first ${count(pi.length)} digits.`;
            return;
        }

        const [before, match, after] = around(pi, position, digits.length);
        const mark = document.createElement("mark");
        mark.textContent = match;

        const line = document.createElement("span");
        line.className = "line";
        line.append(before, mark, after);

        const which =
            positions.length === 1
                ? "the only one"
                : `${count(at + 1)}\u00a0of\u00a0${count(positions.length)}`;
        answer.replaceChildren(line, ` at digit\u00a0${count(position)}, ${which}`);
        show(position, digits.length);
    };

    const search = async (): Promise<void> => {
        digits = input.value.replace(/\D/g, "");

        if (digits === "") {
            answer.textContent = "Type some digits to look for.";
            input.focus();
            return;
        }

        const asked = digits;

        try {
            const all = await loadPi();
            pi = all.slice(1, all.length);
        } catch {
            answer.textContent = "Couldn't load the digits. Check your connection and try again.";
            return;
        }

        if (asked === digits) {
            positions = findDigits(pi, digits);
            at = 0;
            history.replaceState(history.state, "", `?find=${digits}`);
            tell();
        }
    };

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        void search();
    });

    for (const button of steps) {
        button.addEventListener("click", () => {
            at = (at + Number(button.dataset.step) + positions.length) % positions.length;
            tell();
        });
    }

    form.hidden = false;
    input.value = new URLSearchParams(location.search).get("find") ?? "";

    if (input.value !== "") {
        void search();
    }
}

if (form && input && answer) {
    startFind(form, input, answer);
}

if (copy) {
    copy.hidden = false;
    copy.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(`3.${shown}`);
            copy.textContent = "Copied";
        } catch {
            copy.textContent = "Couldn't copy";
        }

        setTimeout(() => {
            copy.textContent = "Copy all";
        }, 2000);
    });
}
