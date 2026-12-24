import type { Plans } from "@spidrun/core";

import { ChunkFace, partsOf } from "../learn/Node";
import type { PageWords, ResultProps } from "./endings";
import { Page } from "./Page";
import styles from "./Page.module.scss";

interface OfferPageProps extends ResultProps {
    words: PageWords;
    chunk: number;
    plans: Plans;
}

/** Every section of a chunk is done, so all hundred digits can be typed in one go. */
export function OfferPage(props: OfferPageProps) {
    return (
        <Page
            {...props}
            art={
                <span class={styles.node} aria-hidden="true">
                    <ChunkFace
                        chunk={props.chunk}
                        state="now"
                        parts={partsOf(props.plans, props.chunk, () => 1)}
                    />
                </span>
            }
        />
    );
}
