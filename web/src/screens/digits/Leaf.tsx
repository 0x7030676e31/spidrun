import type { PiDigits, Plans, Span } from "@spidrun/core";
import { For } from "solid-js";

import { count } from "../../lib/format";
import styles from "./Leaf.module.scss";
import { chunksOn, linesOf, type Mark, pieces, type View } from "./pages";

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

    return (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: what scrolls has to be reachable with a keyboard.
        <section ref={props.ref} class={styles.leaf} tabIndex={0} aria-label="Digits of pi">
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
