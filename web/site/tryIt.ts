import { isCalm } from "../src/lib/motion";
import { createLead } from "./lead";
import { nextStep, press, STEPS, stepOf, TRIAL, TRIAL_START } from "./trial";

/** How long a finished step stays on the tape before the next one clears it. */
const HOLD = 650;

/** Brings the welcome's small lesson to life. Returns a way to stop it. */
export function startTrial(root: HTMLElement): () => void {
    const find = <T extends Element>(selector: string): T => {
        const el = root.querySelector<T>(selector);

        if (el === null) {
            throw new Error(`the trial is missing ${selector}`);
        }

        return el;
    };

    const say = find<HTMLElement>("[data-say]");
    const next = find<HTMLButtonElement>("[data-next]");
    const go = find<HTMLButtonElement>("[data-welcome-start]");
    const line = find<HTMLElement>("[data-tape]");
    const tape = [...root.querySelectorAll<HTMLElement>("[data-tape] i")];
    const keys = new Map(
        [...root.querySelectorAll<HTMLButtonElement>("[data-digit]")].map((key) => [
            key.dataset.digit ?? "",
            key,
        ]),
    );
    const lead = createLead(find<SVGElement>("[data-lead]"), (digit) => {
        for (const [name, key] of keys) {
            key.toggleAttribute("data-covered", name === digit);
        }
    });

    let trial = TRIAL_START;
    /** Between steps, when keys do nothing. */
    let waiting = false;
    let timer = 0;

    const light = (digit: string | undefined): void => {
        for (const [name, key] of keys) {
            key.toggleAttribute("data-next-key", name === digit);
        }
    };

    const draw = (): void => {
        const step = stepOf(trial);
        line.toggleAttribute("data-short", step.to <= 5);

        tape.forEach((cell, i) => {
            const typed = i < trial.place;
            cell.textContent = typed || (!step.recall && i < step.to) ? (TRIAL[i] ?? "") : "";
            cell.dataset.is = typed ? "typed" : i >= step.to ? "later" : i === trial.place ? "now" : "ahead";
        });
    };

    const begin = (walk = false): void => {
        const step = stepOf(trial);
        waiting = false;
        draw();

        if (step.recall) {
            lead.hide();
            light(undefined);
            say.textContent = trial.step === 4 ? "Both together, from memory" : "Now from memory";
        } else {
            lead.begin(TRIAL.slice(step.from, step.to), walk);
            light(TRIAL[step.from]);
            // The digits themselves are only on the hidden tape, so a screen reader hears them here.
            const digits = document.createElement("span");
            digits.className = "spoken";
            digits.textContent = `: ${[...TRIAL.slice(step.from, step.to)].join(" ")}`;
            say.replaceChildren("Follow the path", digits);
        }
    };

    const later = (run: () => void): void => {
        waiting = true;
        timer = window.setTimeout(run, HOLD);
    };

    const cheer = (text: string, button: HTMLButtonElement): void => {
        waiting = true;
        say.textContent = text;
        root.dataset.cheer = "";
        button.hidden = false;
        // So Enter goes on for someone who typed the digits.
        button.focus({ preventScroll: true });
    };

    const finish = (): void => {
        if (trial.step === 1) {
            cheer("Five from memory!", next);
        } else if (trial.step === STEPS.length - 1) {
            cheer("Ten from memory!", go);
        } else {
            later(() => {
                trial = nextStep(trial);
                begin();
            });
        }
    };

    const shake = (el: Element): void => {
        if (!isCalm()) {
            el.animate(
                [0, -6, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
                { duration: 220 },
            );
        }
    };

    const enter = (digit: string): void => {
        if (waiting) {
            return;
        }

        const asked = trial.place;
        const step = stepOf(trial);
        const { trial: after, result } = press(trial, digit);
        trial = after;

        if (result === "wrong") {
            const key = keys.get(digit);
            key?.setAttribute("data-wrong", "");
            window.setTimeout(() => key?.removeAttribute("data-wrong"), 320);
            shake(line);

            if (step.recall) {
                light(TRIAL[asked]);
                say.textContent = `It's ${TRIAL[asked]}`;
            }

            return;
        }

        if (result === "again") {
            // The last digit still shows before the slots empty.
            const cell = tape[asked];

            if (cell) {
                cell.textContent = digit;
                cell.dataset.is = "typed";
            }

            light(undefined);
            say.textContent = "One mistake. Once more";
            later(() => {
                waiting = false;
                draw();
            });

            return;
        }

        draw();

        if (step.recall) {
            light(undefined);

            if (say.textContent.startsWith("It's")) {
                say.textContent = "Keep going";
            }
        } else {
            lead.to(trial.place - step.from);
            light(result === "done" ? undefined : TRIAL[trial.place]);
        }

        if (result === "done") {
            finish();
        }
    };

    const onKeyDown = (event: KeyboardEvent): void => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || !/^\d$/.test(event.key)) {
            return;
        }

        const key = keys.get(event.key);
        key?.setAttribute("data-down", "");
        window.setTimeout(() => key?.removeAttribute("data-down"), 90);
        enter(event.key);
    };

    for (const [digit, key] of keys) {
        // At the touch, not at the lift: fast typing overlaps keys.
        key.addEventListener("pointerdown", (event) => {
            if (event.button === 0) {
                enter(digit);
            }
        });
        // A screen reader or Enter clicks without a pointer, which counts no taps.
        key.addEventListener("click", (event) => {
            if (event.detail === 0) {
                enter(digit);
            }
        });
    }

    next.addEventListener("click", () => {
        next.hidden = true;
        delete root.dataset.cheer;
        trial = nextStep(trial);
        begin(true);
    });

    document.addEventListener("keydown", onKeyDown);
    begin(true);

    return () => {
        clearTimeout(timer);
        lead.hide();
        document.removeEventListener("keydown", onKeyDown);
    };
}
