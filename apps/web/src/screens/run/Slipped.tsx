import type { PiDigits } from "@spidrun/core";
import { onMount, Show } from "solid-js";

import type { Outcome } from "../../account/account";
import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { xpOf } from "../../lib/words";
import { Button } from "../../ui/Button";
import { onKey } from "../../ui/onKey";
import styles from "./Slipped.module.scss";

interface SlippedProps {
    outcome: Outcome | null;
    /** The wrong key, unless the app was closed since. */
    typed: number | null;
    pi: PiDigits;
    onAgain: () => void;
    onMend: (position: number) => void;
    onClose: () => void;
}

function said({ session, run, before }: Outcome): string {
    const right = session.reached - session.from + 1;
    const { furthest } = before.learning;
    const isFurthest = furthest > 0 && right > furthest;
    const words = [isFurthest ? "Your furthest yet." : "", run ? xpOf(run) : ""].filter(Boolean);

    return words.join(" ") || "Right at the start. It happens.";
}

/** Takes the keypad's place when a perfect pass breaks. */
export function Slipped(props: SlippedProps) {
    const slip = linger(() => props.outcome, 180);

    return (
        <Show when={slip.shown()}>
            {(outcome) => <Panel {...props} outcome={outcome()} going={slip.going()} />}
        </Show>
    );
}

function Panel(props: SlippedProps & { outcome: Outcome; going: boolean }) {
    let again!: HTMLDivElement;
    const position = props.outcome.session.reached + 1;
    const wrong = props.typed;

    onMount(() => again.querySelector("button")?.focus({ preventScroll: true }));

    onKey((event) => {
        if (event.key === "Escape" && !props.going) {
            event.preventDefault();
            props.onClose();
        }
    });

    return (
        <div
            ref={again}
            class={styles.panel}
            role="alert"
            data-going={props.going || undefined}
            inert={props.going}
        >
            <h1>
                Digit {count(position)} is {props.pi.at(position)}
                {wrong === null ? "" : `, not ${wrong}`}
            </h1>
            <p>{said(props.outcome)}</p>
            <Button kind="main" onClick={() => props.onAgain()}>
                Try again
            </Button>
            <Button kind="quiet" onClick={() => props.onMend(position)}>
                Practice this group
            </Button>
        </div>
    );
}
