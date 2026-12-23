import { For, Match, Switch } from "solid-js";

import { isDesign } from "../designs";
import styles from "./PassMeter.module.scss";

interface PassMeterProps {
    /** Digits in each section of the chunk. */
    sections: readonly number[];
    typed: number;
    whole: boolean;
}

const MID = 60;
const RADIUS = 52;
/** Half the gap between two arcs, in radians. */
const GAP = 0.13;

function point(angle: number): string {
    return `${(MID + RADIUS * Math.sin(angle)).toFixed(2)} ${(MID - RADIUS * Math.cos(angle)).toFixed(2)}`;
}

function arc(from: number, to: number): string {
    return `M${point(from)}A${RADIUS} ${RADIUS} 0 ${to - from > Math.PI ? 1 : 0} 1 ${point(to)}`;
}

/** How much of the hundred is there, section by section. */
export function PassMeter(props: PassMeterProps) {
    const parts = () => {
        let before = 0;

        return props.sections.map((digits) => {
            const from = before;
            before += digits;

            return { digits, from, to: before };
        });
    };
    const share = ({ digits, from }: { digits: number; from: number }): number =>
        Math.max(0, Math.min(1, (props.typed - from) / digits));
    const angle = (digit: number): number => (digit / 100) * 2 * Math.PI;
    const gap = () => (props.sections.length > 1 ? (props.sections.length > 12 ? 0.02 : GAP) : 0.0005);

    return (
        <Switch>
            <Match when={isDesign("pass", "ring")}>
                <div class={styles.ring} data-whole={props.whole || undefined}>
                    <svg viewBox="0 0 120 120" aria-hidden="true">
                        <For each={parts()}>
                            {(part) => <path d={arc(angle(part.from) + gap(), angle(part.to) - gap())} />}
                        </For>
                        <For each={parts()}>
                            {(part) => (
                                <path
                                    class={styles.fill}
                                    d={arc(angle(part.from) + gap(), angle(part.to) - gap())}
                                    pathLength="1"
                                    style={{ "--done": share(part) }}
                                />
                            )}
                        </For>
                        <For each={parts()}>
                            {(part) => (
                                <path
                                    class={styles.join}
                                    d={arc(angle(part.to) - gap(), angle(part.to) + gap())}
                                    pathLength="1"
                                />
                            )}
                        </For>
                    </svg>
                    <output aria-live="off">
                        <b>{props.typed}</b>
                        <span>of 100</span>
                    </output>
                </div>
            </Match>
            <Match when={isDesign("pass", "bar")}>
                <div class={styles.bar} aria-hidden="true">
                    <For each={parts()}>
                        {(part) => (
                            <i style={{ "flex-grow": part.digits }}>
                                <u style={{ transform: `scaleX(${share(part)})` }} />
                            </i>
                        )}
                    </For>
                </div>
            </Match>
        </Switch>
    );
}
