import { onMount } from "solid-js";

import { count } from "../../lib/format";
import { isCalm } from "../../lib/motion";
import slipped from "../../screens/run/KeypadPanel.module.scss";
import { Button } from "../../ui/Button";

/** Between two digits, in ms. */
const BEAT = 8;

/** A light runs through all hundred digits and leaves them green; the medal comes after Continue. */
export function LitUp(props: { chunk: number; onDone: () => void }) {
    let panel!: HTMLDivElement;

    onMount(() => {
        const green = getComputedStyle(document.documentElement).getPropertyValue("--link");

        for (const [i, digit] of document.querySelectorAll("[data-pos][data-look=typed]").entries()) {
            digit.animate(
                [
                    { transform: "none" },
                    { color: green, transform: "translateY(-6px) scale(1.14)", offset: 0.35 },
                    { color: green, transform: "none" },
                ],
                { duration: isCalm() ? 1 : 340, delay: isCalm() ? 0 : i * BEAT, fill: "forwards" },
            );
        }

        panel.querySelector("button")?.focus({ preventScroll: true });
    });

    return (
        <div ref={panel} class={slipped.panel} role="alert">
            <h1>Perfect!</h1>
            <p>You know chunk {count(props.chunk)} by heart.</p>
            <Button kind="main" onClick={() => props.onDone()}>
                Continue
            </Button>
        </div>
    );
}
