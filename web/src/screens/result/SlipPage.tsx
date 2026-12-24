import { CHUNK, chunkOf, chunkSpan, groupsOf, type PiDigits, type Plans } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount } from "solid-js";

import { count } from "../../lib/format";
import { isCalm } from "../../lib/motion";
import { Rho } from "../../ui/Rho";
import { partsOf } from "../learn/Node";
import { PassMeter } from "../run/PassMeter";
import type { PageWords, ResultProps } from "./endings";
import { Page } from "./Page";
import styles from "./SlipPage.module.scss";

/** The page has come in before the bar fills, in ms. */
const FILL_AT = 420;
/** At least this many digits are seen before the one that was missed. */
const LEAD = 4;

interface SlipPageProps extends ResultProps {
    words: PageWords;
    /** The digit that was missed. */
    position: number;
    /** The furthest try before this one, in digits of the hundred. */
    furthest: number;
    plans: Plans;
    pi: PiDigits;
}

/** A perfect pass that slipped: how far it went, and the digit that was missed among those around it. */
export function SlipPage(props: SlipPageProps) {
    const { position, furthest, plans, pi } = props;
    const chunk = chunkOf(position);
    const [first] = chunkSpan(chunk);
    const [start, end] = groupsOf(plans, chunk).find(([, to]) => position <= to) ?? [first, position];
    const from = Math.max(first, Math.min(start, position - LEAD));
    const right = position - first;
    const [typed, setTyped] = createSignal(isCalm() ? right : 0);

    onMount(() => {
        const timer = setTimeout(() => setTyped(right), FILL_AT);
        onCleanup(() => clearTimeout(timer));
    });

    return (
        <Page {...props} art={<Rho mood="thinking" />}>
            <div class={styles.slip}>
                <div class={styles.way}>
                    <PassMeter
                        sections={partsOf(plans, chunk, () => 0).map(({ digits }) => digits)}
                        typed={typed()}
                    />
                    {furthest > right && (
                        <i style={{ left: `${(100 * furthest) / CHUNK}%` }} aria-hidden="true" />
                    )}
                </div>
                <div class={styles.digits} aria-hidden="true">
                    <For each={Array.from({ length: end - from + 1 }, (_, i) => from + i)}>
                        {(at) => (
                            <span data-look={at < position ? "typed" : at === position ? "missed" : "ahead"}>
                                {at > position ? "" : pi.at(at)}
                            </span>
                        )}
                    </For>
                </div>
                <p class={styles.answer}>
                    Digit {count(position)} is <b>{pi.at(position)}</b>
                </p>
            </div>
        </Page>
    );
}
