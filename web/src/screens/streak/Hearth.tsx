import { createEffect, onCleanup } from "solid-js";

import { heatOf } from "../../lib/heat";
import { isCalm } from "../../lib/motion";
import { flame } from "./flame";
import styles from "./Hearth.module.scss";

/** The flame of a streak as it is right now: burning, or gray until today is done. */
export function Hearth(props: { streak: number; lit: boolean }) {
    let canvas!: HTMLCanvasElement;
    let glow!: HTMLElement;

    createEffect(() => {
        const { burn, cold, power } = flame(canvas, heatOf(props.streak), props.streak);
        glow.style.opacity = props.lit ? String(0.55 + 0.25 * power) : "0";

        if (!props.lit) {
            cold();
            return;
        }

        const start = performance.now();
        let frame = 0;

        const go = (): void => {
            burn((performance.now() - start) / 1000);

            if (!isCalm()) {
                frame = requestAnimationFrame(go);
            }
        };

        go();
        onCleanup(() => cancelAnimationFrame(frame));
    });

    return (
        <div class={styles.hearth} aria-hidden="true">
            <i ref={glow} />
            <canvas ref={canvas} />
        </div>
    );
}
