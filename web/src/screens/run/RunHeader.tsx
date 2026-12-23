import { CHUNK, type Session } from "@spidrun/core";
import { createMemo, type JSX, Show } from "solid-js";

import { count } from "../../lib/format";
import { isCalm } from "../../lib/motion";
import { whenChanged } from "../../lib/whenChanged";
import { CloseIcon } from "../../ui/icons";
import styles from "./RunHeader.module.scss";
import run from "./RunScreen.module.scss";

/** Digits in a row without a slip from which the count glows, a little more each time. */
const GLOWS = [25, 50, 100];

interface RunHeaderProps {
    session: Session;
    /** Digits typed in this run. */
    typed: number;
    /** The furthest try at a perfect pass before this one. */
    furthest: number;
    /** The number is drawn somewhere else. */
    bare?: boolean;
    onLeave: () => void;
    /** What the mode has on the right: lives or Peek. */
    children: JSX.Element;
}

/** The way out, where the player is in pi, and what the mode adds, each always in the same place. */
export function RunHeader(props: RunHeaderProps) {
    let number!: HTMLElement;
    const isPass = () => props.session.mode === "pass";
    const shown = () => (isPass() ? props.typed : props.session.reached);
    const inRow = () => props.session.reached - (props.session.slips.at(-1) ?? props.session.from) + 1;
    const glow = createMemo(() => GLOWS.filter((digits) => inRow() >= digits).length);

    /** The number is where in pi the player is, so what is typed here is said under it. */
    const under = (): string => {
        if (isPass()) {
            return `of ${CHUNK}${props.furthest > 0 ? `, best ${props.furthest}` : ""}`;
        }

        return props.session.from > 1 ? `${count(props.typed)} typed` : shown() === 1 ? "digit" : "digits";
    };

    whenChanged(
        () => glow() + Math.floor(shown() / CHUNK) * (GLOWS.length + 1),
        (now, before = 0) => {
            if (now > before && !isCalm()) {
                number.animate(
                    [
                        { transform: "none" },
                        { transform: "scale(1.16)", offset: 0.35 },
                        { transform: "none" },
                    ],
                    { duration: 400, easing: "ease-out" },
                );
            }
        },
    );

    return (
        <header class={styles.bar}>
            <button type="button" class={run.close} aria-label="Leave" onClick={() => props.onLeave()}>
                <CloseIcon />
            </button>
            <Show when={!props.bare} fallback={<i />}>
                <output class={styles.count} aria-live="off">
                    <b ref={number} data-glow={glow()} style={{ "--letters": count(shown()).length }}>
                        {count(shown())}
                    </b>
                    <span>{under()}</span>
                </output>
            </Show>
            <div class={styles.right}>{props.children}</div>
        </header>
    );
}
