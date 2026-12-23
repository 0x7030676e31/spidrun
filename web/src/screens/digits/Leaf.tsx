import type { PiDigits, Plans, Span } from "@spidrun/core";
import { createMemo, For } from "solid-js";

import { count } from "../../lib/format";
import styles from "./Leaf.module.scss";
import { chunksOn, GAP, linesOf, type Mark, pieces, type View, widthOf } from "./pages";

/** Five groups of five, in em. */
const MOST = 17.5;

interface LeafProps {
    ref: HTMLElement;
    page: number;
    /** The chunk being learned. */
    current: number;
    view: View;
    plans: Plans;
    pi: PiDigits;
    markAt: (position: number) => Mark | undefined;
}

/** One page of digits, by chunk. */
export function Leaf(props: LeafProps) {
    const status = (chunk: number): string =>
        chunk > props.current ? "Not learned yet" : chunk === props.current ? "Learning now" : "";

    /** One size for the whole page. A line of the player's own that would make it tiny takes two rows instead. */
    const ems = createMemo(() =>
        Math.min(
            MOST,
            widthOf(chunksOn(props.page).flatMap((chunk) => linesOf(chunk, props.view, props.plans))),
        ),
    );

    return (
        <section
            ref={props.ref}
            class={styles.leaf}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: what scrolls has to be reachable with a keyboard.
            tabIndex={0}
            aria-label="Digits of pi"
            style={{ "--ems": ems(), "--gap": `${GAP}em` }}
        >
            <For each={chunksOn(props.page)}>
                {(chunk) => (
                    <div data-chunk={chunk}>
                        <h2>
                            Chunk {count(chunk)}
                            <span>{status(chunk)}</span>
                        </h2>
                        <For each={linesOf(chunk, props.view, props.plans)}>
                            {(groups) => (
                                <p data-view={props.view}>
                                    <small>{count(groups[0]?.[0] ?? 0)}</small>
                                    <span>
                                        <For each={groups}>
                                            {(group) => <Group {...props} group={group} />}
                                        </For>
                                    </span>
                                </p>
                            )}
                        </For>
                    </div>
                )}
            </For>
        </section>
    );
}

function Group(props: Pick<LeafProps, "pi" | "markAt"> & { group: Span }) {
    return (
        <span>
            <For each={pieces(props.group, props.markAt)}>
                {({ span, mark }) => <span data-mark={mark}>{props.pi.slice(...span)}</span>}
            </For>
        </span>
    );
}
