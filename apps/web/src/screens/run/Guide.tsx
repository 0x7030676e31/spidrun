import { type Accessor, createEffect, createMemo, createSignal, For, on, onCleanup, Show } from "solid-js";

import { KEYS, keyCenter, movesOf, type Pad, stopsOf } from "../../lib/keypadPath";
import { isCalm } from "../../lib/motion";
import styles from "./Guide.module.scss";

export interface GuideProps {
    digits: string;
    /** Index in `digits` of the one asked for. */
    at: number;
    /** Shows the whole way until the first key. */
    whole?: boolean;
    /** Goes up every time the way should walk by itself, from the first digit to the last. */
    walks?: number;
}

const BEAT = 420;
const FIRST_BEAT = 200;
/** Drawing the whole way takes no longer than this, in ms. */
const DRAWN = 3200;
const DOT = 21;

/** The digit the guide is at: the player's, or the one a walk has come to. */
export function useWalk(guide: Accessor<GuideProps | null>): Accessor<number> {
    const [walked, setWalked] = createSignal<number | null>(null);

    createEffect(
        on(
            () => guide()?.walks ?? 0,
            (walks) => {
                const length = guide()?.digits.length ?? 0;

                if (walks === 0 || isCalm()) {
                    return;
                }

                setWalked(0);
                const starts = setTimeout(() => {
                    const timer = setInterval(() => {
                        const next = (walked() ?? 0) + 1;

                        if (next > length) {
                            clearInterval(timer);
                        }

                        setWalked(next > length ? null : next);
                    }, BEAT);

                    stop = () => clearInterval(timer);
                }, FIRST_BEAT);
                let stop = (): void => clearTimeout(starts);

                onCleanup(() => {
                    stop();
                    setWalked(null);
                });
            },
        ),
    );

    return () => walked() ?? guide()?.at ?? 0;
}

/** Leads through a group on the keypad under it: the key to press is lit, with a thin line to the one after. */
export function Guide(props: { digits: string; at: number; whole: boolean; pad: Pad }) {
    const centerOf = (digit: string) => keyCenter(digit, props.pad);
    const stops = createMemo(() => stopsOf(props.digits, props.pad));
    const isDone = () => props.at >= props.digits.length;
    const stop = createMemo(() => {
        const at = stops().findIndex(({ from, times }) => props.at < from + times);

        return at < 0 ? stops().length - 1 : at;
    });
    const here = () => stops()[stop()] ?? { ...centerOf("0"), digit: "0", from: 0, times: 1 };
    const left = () => here().from + here().times - Math.max(props.at, here().from);
    const beat = () => Math.min(260, DRAWN / Math.max(1, stops().length - 1));
    const lit = () => (isDone() ? null : props.whole ? (stops().at(-1)?.digit ?? null) : here().digit);

    return (
        <svg
            class={styles.guide}
            viewBox={`0 0 ${props.pad.width} ${props.pad.height}`}
            style={{ "--late": `${props.whole ? beat() * (stops().length - 1) : 0}ms` }}
            aria-hidden="true"
        >
            <Show when={props.whole} fallback={<Follow />}>
                <Whole />
            </Show>
            <For each={KEYS}>
                {(digit) => (
                    <text
                        class={styles.digit}
                        data-lit={lit() === digit || undefined}
                        x={centerOf(digit).x}
                        y={centerOf(digit).y}
                    >
                        {digit}
                    </text>
                )}
            </For>
        </svg>
    );

    function Follow() {
        return (
            <>
                <For each={stops().slice(1)}>
                    {(to, i) => (
                        <line
                            class={styles.move}
                            data-way={i() === stop() ? "ahead" : i() === stop() - 1 ? "back" : undefined}
                            x1={stops()[i()]?.x}
                            y1={stops()[i()]?.y}
                            x2={to.x}
                            y2={to.y}
                        />
                    )}
                </For>
                <Show when={props.at > 0 && `${props.at}`} keyed>
                    <circle
                        class={styles.ring}
                        cx={centerOf(props.digits.charAt(props.at - 1)).x}
                        cy={centerOf(props.digits.charAt(props.at - 1)).y}
                        r={DOT}
                    />
                </Show>
                <g
                    class={styles.head}
                    data-gone={isDone() || undefined}
                    style={{ transform: `translate(${here().x}px, ${here().y}px)` }}
                >
                    <circle r={DOT} />
                    <Show when={left() > 1}>
                        <Times n={left()} x={0} y={0} />
                    </Show>
                </g>
            </>
        );
    }

    function Whole() {
        const moves = createMemo(() => movesOf(stops(), props.pad));
        const first = () => stops()[0];
        const last = () => stops().at(-1);
        const doubled = () => stops().filter(({ times }) => times > 1);

        return (
            <g style={{ "--beat": `${beat()}ms`, "--all": moves().length }}>
                <For each={moves()}>
                    {(d, i) => (
                        <path
                            class={styles.drawn}
                            d={d}
                            pathLength="1"
                            style={{ "--i": i(), "--strong": 0.4 + (0.6 * (i() + 1)) / moves().length }}
                        />
                    )}
                </For>
                <circle class={styles.start} cx={first()?.x} cy={first()?.y} r={DOT} />
                <circle
                    class={styles.end}
                    cx={last()?.x}
                    cy={last()?.y}
                    r={last()?.digit === first()?.digit ? DOT * 0.72 : DOT}
                />
                <For each={doubled()}>{({ times, x, y }) => <Times n={times} x={x} y={y} />}</For>
            </g>
        );
    }
}

/** How many times in a row to press a key, at its corner. */
function Times(props: { n: number; x: number; y: number }) {
    return (
        <g class={styles.times} transform={`translate(${props.x + 26} ${props.y - 22})`}>
            <circle r="13" />
            <text>×{props.n}</text>
        </g>
    );
}
