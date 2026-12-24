import type { Plans } from "@spidrun/core";
import { createSignal, onCleanup, onMount } from "solid-js";

import { isCalm } from "../../lib/motion";
import { ChunkFace, partsOf } from "../learn/Node";
import type { PageWords, ResultProps } from "./endings";
import { Page } from "./Page";
import styles from "./Page.module.scss";

/** The sections are seen for a moment before they come together, in ms. */
const APART = 180;

interface OfferPageProps extends ResultProps {
    words: PageWords;
    chunk: number;
    plans: Plans;
}

/** Every section of a chunk is done, so its ring closes and all hundred digits can be typed in one go. */
export function OfferPage(props: OfferPageProps) {
    const [joined, setJoined] = createSignal(isCalm());

    onMount(() => {
        const timer = setTimeout(() => setJoined(true), APART);
        onCleanup(() => clearTimeout(timer));
    });

    return (
        <Page
            {...props}
            art={
                <span class={styles.node} aria-hidden="true">
                    <ChunkFace
                        chunk={props.chunk}
                        state="now"
                        parts={partsOf(props.plans, props.chunk, () => 1)}
                        apart={!joined()}
                    />
                </span>
            }
        />
    );
}
