import { type Accessor, createEffect, createMemo, createSignal, For, on, onCleanup, Show } from "solid-js";

import {
    KEYS,
    keyCenter,
    movesOf,
    PAD,
    type Pad,
    type Point,
    type Stop,
    stopsOf,
} from "../../lib/keypadPath";
import { linger } from "../../lib/linger";
import { isCalm } from "../../lib/motion";
import { part, smooth } from "../../lib/timeline";
import { whenChanged } from "../../lib/whenChanged";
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

/** From one key of a walk to the next, in ms. */
export const BEAT = 420;
export const FIRST_BEAT = 200;
/** Drawing the whole way takes no longer than this, in ms. */
const DRAWN = 3200;
/** How fast the marker comes closer to its key: it chases it rather than playing a fixed step, so it never holds up fast typing. */
const CHASE = 50;
const WALK = 75;
const GROW_MS = 240;
const DIP_MS = 200;
const FADE_MS = 180;

/** The digit the guide is at: the player's, or the one a walk has come to. */
export function useWalk(guide: Accessor<GuideProps | null>): {
    at: Accessor<number>;
    walking: Accessor<boolean>;
} {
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

    return { at: () => walked() ?? guide()?.at ?? 0, walking: () => walked() !== null };
}

/** Where the marker is, in stops: 2.5 is halfway between the third and the fourth. */
function useChase(props: { goal: number; at: number; walking: boolean }) {
    const [now, setNow] = createSignal(performance.now());
    const [place, setPlace] = createSignal(props.goal);
    const [resting, setResting] = createSignal(isCalm());
    let born = isCalm() ? Number.NEGATIVE_INFINITY : performance.now();
    let dipped = Number.NEGATIVE_INFINITY;
    let frame = 0;

    const step = (time: number): void => {
        // A frame can carry a time from just before it was asked for.
        const passed = Math.max(0, Math.min(50, time - now()));
        const left = (props.goal - place()) * Math.exp(-passed / (props.walking ? WALK : CHASE));
        const isThere = Math.abs(left) < 0.004;

        setNow(time);
        setPlace(isThere ? props.goal : props.goal - left);

        const isDone = isThere && time - born > GROW_MS && time - dipped > DIP_MS;
        setResting(isDone);
        frame = isDone ? 0 : requestAnimationFrame(step);
    };

    const wake = (): void => {
        if (isCalm()) {
            setPlace(props.goal);
        } else if (frame === 0) {
            setResting(false);
            setNow(performance.now());
            frame = requestAnimationFrame(step);
        }
    };

    const appear = (): void => {
        if (!isCalm()) {
            born = performance.now();
        }

        setPlace(props.goal);
        wake();
    };

    createEffect(
        on([() => props.at, () => props.goal], ([at, goal], before) => {
            if (before && at < before[0]) {
                // Back to the start or to where the player was: it comes up there instead of flying over.
                appear();
                return;
            }

            if (before && at > before[0] && goal === before[1]) {
                dipped = performance.now();
            }

            wake();
        }),
    );

    onCleanup(() => cancelAnimationFrame(frame));

    return {
        place,
        resting,
        appear,
        grown: () => smooth(part(now(), born, GROW_MS)),
        dip: () => 1 - 0.3 * Math.sin(Math.PI * part(now(), dipped, DIP_MS)),
    };
}

const mix = (a: Point, b: Point, k: number): Point => ({
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
});

interface GuideWay {
    digits: string;
    at: number;
    whole: boolean;
    walking: boolean;
    pad: Pad;
    /** Fading out, over keys that have their own digits again. */
    going: boolean;
}

/** Leads through a group on the keypad under it: a marker on the key to press, with a thin line to the one after. */
export function Guide(props: GuideWay) {
    const centerOf = (digit: string) => keyCenter(digit, props.pad);
    const stops = createMemo(() => stopsOf(props.digits, props.pad));
    const isDone = () => props.at >= props.digits.length;
    const goal = createMemo(() => {
        const at = stops().findIndex(({ from, times }) => props.at < from + times);

        return at < 0 ? stops().length - 1 : at;
    });
    const chase = useChase({
        get goal() {
            return goal();
        },
        get at() {
            return props.at;
        },
        get walking() {
            return props.walking;
        },
    });
    const whole = linger(() => props.whole || null, FADE_MS);
    const beat = () => Math.min(260, DRAWN / Math.max(1, stops().length - 1));

    /** The stop behind the marker, the ones before and after it, and how far it is from one to the next. */
    const from = () => Math.min(stops().length - 1, Math.floor(chase.place() + 0.001));
    const gone = () => Math.max(0, chase.place() - from());
    const stop = (i: number): Stop | undefined => stops()[from() + i];
    const head = (): Point => {
        const [a, b] = [stop(0) ?? centerOf("0"), stop(1)];

        return b ? mix(a, b, gone()) : a;
    };

    /** The digit under the marker, which is dark on it. */
    const lit = createMemo(() => {
        if (isDone() || props.going) {
            return null;
        }

        if (props.whole) {
            return stops().at(-1)?.digit ?? null;
        }

        const { x, y } = head();

        return (
            [stop(0), stop(1)].find((one) => one && Math.hypot(one.x - x, one.y - y) < PAD.dot * 0.7)
                ?.digit ?? null
        );
    });

    whenChanged(
        () => props.whole,
        (isWhole) => isWhole || chase.appear(),
    );

    return (
        <svg
            class={styles.guide}
            viewBox={`0 0 ${props.pad.width} ${props.pad.height}`}
            style={{ "--late": `${props.whole ? beat() * (stops().length - 1) : 0}ms` }}
            data-going={props.going || undefined}
            aria-hidden="true"
        >
            <g class={styles.look} data-off={props.whole || undefined}>
                <Follow />
            </g>
            <Show when={whole.shown()}>
                <g class={styles.look} data-off={whole.going() || undefined}>
                    <Whole />
                </g>
            </Show>
            <For each={KEYS}>
                {(digit) => (
                    <text
                        class={styles.digit}
                        data-key={digit}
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
        const angle = () => {
            const [a, b] = [stop(0), stop(1)];

            return a && b ? (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI : 0;
        };
        /** It stretches a little along the way. */
        const pull = () => 0.22 * Math.sin(Math.PI * gone());
        const size = () => PAD.dot * chase.grown() * chase.dip();
        const near = () => stops()[Math.round(chase.place())];
        const left = () => {
            const here = near();

            return here && Math.abs(chase.place() - Math.round(chase.place())) < 0.25
                ? here.from + here.times - Math.max(props.at, here.from)
                : 0;
        };

        return (
            <>
                <Way from={stop(-1)} to={stop(0)} strong={0.75 * (1 - gone()) * (isDone() ? 0.4 : 1)} />
                <Way from={stop(0)} to={stop(1) && head()} strong={gone() > 0 ? 0.75 : 0} />
                <Way
                    ahead
                    from={head()}
                    to={stop(1) && mix(head(), stop(1) ?? head(), chase.grown())}
                    strong={0.5}
                />
                <Way
                    ahead
                    from={stop(1)}
                    to={stop(2) && mix(stop(1) ?? head(), stop(2) ?? head(), gone())}
                    strong={0.5 * gone()}
                />
                <Show when={props.at > 0 && !props.whole && `${props.at}`} keyed>
                    <circle
                        class={styles.ring}
                        data-last={isDone() || undefined}
                        cx={centerOf(props.digits.charAt(props.at - 1)).x}
                        cy={centerOf(props.digits.charAt(props.at - 1)).y}
                        r={PAD.dot}
                    />
                </Show>
                <Show when={!isDone()}>
                    <Show when={chase.resting() && !props.walking && !props.whole}>
                        <circle class={styles.wait} cx={head().x} cy={head().y} r={PAD.dot} />
                    </Show>
                    <ellipse
                        class={styles.head}
                        rx={size() * (1 + pull())}
                        ry={size() * (1 - pull())}
                        transform={`translate(${head().x} ${head().y}) rotate(${angle()})`}
                    />
                    <Show when={left() > 1 && near()}>{(at) => <Times n={left()} at={at()} />}</Show>
                </Show>
            </>
        );
    }

    function Whole() {
        const moves = createMemo(() => movesOf(stops(), props.pad));
        const first = () => stops()[0];
        const last = () => stops().at(-1);
        /** Every key that is pressed several times in a row, with the most it ever is. */
        const repeated = () =>
            KEYS.flatMap((digit) => {
                const all = stops().filter((one) => one.digit === digit);
                const most = Math.max(0, ...all.map(({ times }) => times));

                return most > 1 && all[0] ? [{ ...all[0], times: most }] : [];
            });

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
                <Show when={moves().length > 1 && !isCalm()}>
                    <path
                        class={styles.comet}
                        d={moves()
                            .map((d, i) => (i === 0 ? d : d.slice(d.indexOf("Q"))))
                            .join("")}
                        pathLength={moves().length}
                    />
                </Show>
                <circle class={styles.start} cx={first()?.x} cy={first()?.y} r={PAD.dot} />
                <circle
                    class={styles.end}
                    cx={last()?.x}
                    cy={last()?.y}
                    r={last()?.digit === first()?.digit ? PAD.dot * 0.72 : PAD.dot}
                />
                <For each={repeated()}>{(stop) => <Times n={stop.times} at={stop} />}</For>
            </g>
        );
    }
}

/** A line between two keys: already typed, or thinner when it is still ahead. */
function Way(props: { from: Point | undefined; to: Point | undefined; strong: number; ahead?: boolean }) {
    return (
        <Show when={props.strong > 0.01 && props.from && props.to}>
            <line
                class={styles.way}
                data-ahead={props.ahead || undefined}
                x1={props.from?.x}
                y1={props.from?.y}
                x2={props.to?.x}
                y2={props.to?.y}
                opacity={props.strong}
            />
        </Show>
    );
}

/** How many times in a row to press a key, at its corner. */
function Times(props: { n: number; at: Point }) {
    return (
        <g transform={`translate(${props.at.x + 26} ${props.at.y - 22})`}>
            <g class={styles.times}>
                <circle r="13" />
                <text>×{props.n}</text>
            </g>
        </g>
    );
}
