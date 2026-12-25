import { createEffect, createSignal, Index, on, onCleanup, Show } from "solid-js";

import { isCalm } from "../lib/motion";
import styles from "./Reel.module.scss";

/** How quickly it catches up: in this many ms it has made about two thirds of what is left of the way. */
const PACE = 130;

/** Where each wheel stands, the ones first: 4.5 is halfway from 4 to 5. One turns only while the one below it goes from 9 to 0. */
function wheelsAt(value: number): number[] {
    const wheels = [value % 10];

    for (let place = 10; place <= Math.ceil(value); place *= 10) {
        const carried = Math.max(0, (wheels.at(-1) ?? 0) - 9);
        wheels.push((Math.floor(value / place) % 10) + carried);
    }

    return wheels;
}

/** A number that rolls to its new value, each digit on its own wheel. Say the number itself next to it for screen readers. */
export function Reel(props: { value: number }) {
    const [at, setAt] = createSignal(props.value);
    let frame = 0;
    let last: number | null = null;

    const roll = (now: number): void => {
        const left = props.value - at();
        const ms = last === null ? 16 : now - last;
        last = now;

        if (Math.abs(left) < 0.02) {
            setAt(props.value);
            frame = 0;
            last = null;
        } else {
            setAt(at() + left * (1 - Math.exp(-ms / PACE)));
            frame = requestAnimationFrame(roll);
        }
    };

    createEffect(
        on(
            () => props.value,
            (value) => {
                if (isCalm()) {
                    setAt(value);
                } else if (frame === 0) {
                    frame = requestAnimationFrame(roll);
                }
            },
            { defer: true },
        ),
    );
    onCleanup(() => cancelAnimationFrame(frame));

    return (
        <span class={styles.reel} aria-hidden="true">
            <Index each={wheelsAt(at())}>
                {(wheel, i) => {
                    const isNew = () => (i > 0 && at() < 10 ** i) || undefined;

                    return (
                        <>
                            <Show when={i > 0 && i % 3 === 0}>
                                <i class={styles.comma} data-new={isNew()}>
                                    ,
                                </i>
                            </Show>
                            <i class={styles.wheel} data-new={isNew()} style={{ "--at": wheel() }} />
                        </>
                    );
                }}
            </Index>
        </span>
    );
}
