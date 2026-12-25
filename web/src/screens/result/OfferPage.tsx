import type { Plans } from "@spidrun/core";
import { createSignal, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { comeIn } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { TickIcon } from "../../ui/icons";
import { ChunkFace, partsOf } from "../learn/Node";
import { Actions } from "./Actions";
import type { ResultProps } from "./endings";
import { onResultKeys } from "./keys";
import styles from "./OfferPage.module.scss";

/** What is done is read, it gets its tick, and what is left comes under it. In ms. */
const READ = 320;
const TICKED = 380;
const NEXT = 300;

interface OfferPageProps extends ResultProps {
    chunk: number;
    /** Only the part that went wrong was gone over: the pass was tried before. */
    isAgain: boolean;
    plans: Plans;
}

/** Every section of a chunk is done, and the way leads on to typing it in one go. */
export function OfferPage(props: OfferPageProps) {
    const show = startShow();
    const [isTicked, setTicked] = createSignal(false);
    const [isNext, setNext] = createSignal(false);
    const [ready, setReady] = createSignal(false);
    const { furthest } = props.outcome.after.learning;
    let top!: HTMLDivElement;

    onMount(async () => {
        onCleanup(() => show.stop());
        comeIn(top, 0, "translateY(8px)", 260);
        await show.rest(READ);
        setTicked(true);
        feedback("score");
        await show.rest(TICKED);
        setNext(true);
        await show.rest(NEXT);
        setReady(true);
    });

    onResultKeys(
        ready,
        () => show.hurry(),
        () => props.onDone(),
    );

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main class={styles.page} onClick={() => show.hurry()}>
            <div class={styles.middle}>
                <div ref={top} class={styles.top}>
                    <div class={styles.face} aria-hidden="true">
                        <ChunkFace chunk={props.chunk} state="now" />
                    </div>
                    <h1>Ready for your perfect pass</h1>
                </div>
                <ol
                    class={styles.steps}
                    data-ticked={isTicked() || undefined}
                    data-next={isNext() || undefined}
                >
                    <li>
                        <i>
                            <TickIcon />
                        </i>
                        <span>
                            <b>
                                {props.isAgain
                                    ? "The part that went wrong"
                                    : `All ${partsOf(props.plans, props.chunk, () => 1).length} sections`}
                            </b>
                            <small>{props.isAgain ? "Gone over once more" : "Done, one by one"}</small>
                        </span>
                    </li>
                    <li>
                        <i />
                        <span>
                            <b>All 100 digits</b>
                            <small>From memory, in one go</small>
                        </span>
                    </li>
                </ol>
                <p class={styles.hope} data-shown={isNext() || undefined}>
                    {props.isAgain && furthest > 0
                        ? `Your best is ${furthest} digits.`
                        : "You can try as often as you like."}
                </p>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
