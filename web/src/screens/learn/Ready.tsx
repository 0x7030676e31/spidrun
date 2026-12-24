import { For, Match, Switch } from "solid-js";

import { designOf, type OptionOf } from "../../dev/designs";
import styles from "./Ready.module.scss";

export type ReadyLook = OptionOf<"ready">;

/** What a chunk looks like once only its perfect pass is left. */
export const readyLook = (): ReadyLook => (__DEV_UI__ ? designOf("ready") : "lit");

/**
 * - `coming`: nothing of it yet.
 * - `waiting`: for the pass.
 * - `passed`: all 100 digits were typed, and it is about to become a learned chunk.
 */
export type ReadyPhase = "coming" | "waiting" | "passed";

/** One circle around the button. */
const AROUND = [..."3141592653589793238462643383"];

/** The part of a look that is under the button. */
export function ReadyUnder(props: { look: ReadyLook }) {
    return (
        <Switch>
            <Match when={props.look === "stack"}>
                {/* The button on top is the fourth. */}
                <span>
                    <For each={[1, 2, 3]}>{(n) => <i class={styles.plate} style={{ "--n": n }} />}</For>
                </span>
            </Match>
            <Match when={props.look === "digits"}>
                <span class={styles.digits} data-extra>
                    <svg viewBox="-54 -54 108 108" aria-hidden="true">
                        <For each={AROUND}>
                            {(digit, i) => (
                                <text
                                    transform={`rotate(${(360 * i()) / AROUND.length}) translate(0 -42)`}
                                    style={{ "--i": i() / AROUND.length }}
                                >
                                    {digit}
                                </text>
                            )}
                        </For>
                    </svg>
                </span>
            </Match>
        </Switch>
    );
}

/** The part of a look that is on the button, over its number. */
export function ReadyOver(props: { look: ReadyLook; number: number; size?: string }) {
    return (
        <Switch>
            <Match when={props.look === "rim"}>
                <span class={styles.rim}>
                    <i class={styles.glint} />
                    <i class={styles.filling} />
                </span>
            </Match>
            <Match when={props.look === "lit"}>
                <span class={styles.lit} aria-hidden="true">
                    <b data-size={props.size}>{props.number}</b>
                    <b data-size={props.size}>{props.number}</b>
                </span>
            </Match>
        </Switch>
    );
}
