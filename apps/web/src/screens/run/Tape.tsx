import type { PiDigits, Session } from "@spidrun/core";
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { isCalm } from "../../lib/motion";
import styles from "./Tape.module.scss";

/** Twenty digits to a line, so a hundred is always five. */
const PER_LINE = 20;
const LINE = 42;
/** Extra room above each new hundred for its label. */
const LABEL = 30;
/** Lines kept above the one being typed; older ones have long faded out. */
const KEPT = 12;
/** How far down the tape the line being typed sits. */
const HEIGHT = 0.7;

const lineOf = (pos: number): number => Math.floor((pos - 1) / PER_LINE);
const topOf = (line: number): number => line * LINE + Math.floor(line / 5) * LABEL;
const range = (from: number, to: number): number[] =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);

function Digit(props: { pos: number; pi: PiDigits; typed: boolean; slipped: boolean }) {
    return (
        <i data-typed={props.typed || undefined} data-fixed={(props.typed && props.slipped) || undefined}>
            {props.typed ? props.pi.at(props.pos) : ""}
        </i>
    );
}

function Line(props: { line: number; pi: PiDigits; reached: number; slips: ReadonlySet<number> }) {
    const first = () => props.line * PER_LINE + 1;
    // Lines already full stop here, so a key only touches the line it lands on.
    const typed = createMemo(() => Math.min(PER_LINE, Math.max(0, props.reached - first() + 1)));

    return (
        <div class={styles.line} style={{ top: `${topOf(props.line)}px` }}>
            <Show when={props.line === 0}>
                <em>3.</em>
            </Show>
            <Show when={props.line > 0 && props.line % 5 === 0}>
                <small>{count(props.line * PER_LINE)}</small>
            </Show>
            {[0, 10].map((start) => (
                <span>
                    {range(start, start + 9).map((i) => (
                        <Digit
                            pos={first() + i}
                            pi={props.pi}
                            typed={i < typed()}
                            slipped={props.slips.has(first() + i)}
                        />
                    ))}
                </span>
            ))}
        </div>
    );
}

/** The digits typed so far. The line being typed keeps its height; the ones above slide up and fade. */
export function Tape(props: { session: Session; pi: PiDigits; wrong: number | null }) {
    let tape!: HTMLDivElement;
    let mark!: HTMLElement;
    const [height, setHeight] = createSignal(0);
    const next = () => Math.min(props.session.reached + 1, props.pi.length);
    const current = createMemo(() => lineOf(next()));
    const lines = createMemo(() => range(Math.max(0, current() - KEPT), current() + 1));
    const slips = createMemo(() => new Set(props.session.slips));
    const column = () => (next() - 1) % PER_LINE;
    const place = () =>
        `translate(calc(${column()} * var(--digit) + ${column() > 9 ? 1 : 0} * var(--gap)), ${topOf(current())}px)`;

    onMount(() => {
        const watcher = new ResizeObserver(() => setHeight(tape.clientHeight));
        watcher.observe(tape);
        onCleanup(() => watcher.disconnect());
    });

    createEffect(
        on(
            () => props.session.slips.length,
            () => {
                if (!isCalm()) {
                    mark.animate(
                        [0, -4, 3, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
                        { duration: 220 },
                    );
                }
            },
            { defer: true },
        ),
    );

    return (
        <div ref={tape} class={styles.tape} aria-hidden="true">
            <div
                class={styles.roll}
                data-still={height() === 0 || undefined}
                style={{
                    transform: `translateY(${Math.round(height() * HEIGHT - LINE / 2 - topOf(current()))}px)`,
                }}
            >
                <For each={lines()}>
                    {(line) => (
                        <Line line={line} pi={props.pi} reached={props.session.reached} slips={slips()} />
                    )}
                </For>
                <div
                    class={styles.caret}
                    style={{ transform: place() }}
                    data-start={column() === 0 || undefined}
                >
                    <b ref={mark}>{props.wrong}</b>
                </div>
            </div>
        </div>
    );
}
