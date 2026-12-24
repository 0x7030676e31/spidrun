import type { Plans } from "@spidrun/core";
import { createSignal, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { comeIn, isCalm } from "../../lib/motion";
import { onPageKey } from "../../ui/onKey";
import { ChunkFace, partsOf } from "../learn/Node";
import { Actions } from "./Actions";
import type { PageWords, ResultProps } from "./endings";
import styles from "./OfferPage.module.scss";

/** When the buttons can be pressed, so a digit typed too much never presses one. The picture doesn't hold them up. */
const READY = 620;
/** The sections are seen for a moment before they come together, in ms. */
const APART = 180;

interface OfferPageProps extends ResultProps {
    words: PageWords;
    chunk: number;
    plans: Plans;
}

/** The sections of a chunk become one ring, and out of it come the hundred digits to type in one go. */
export function OfferPage(props: OfferPageProps) {
    let face!: HTMLDivElement;
    let words!: HTMLDivElement;
    const [ready, setReady] = createSignal(isCalm());
    const [joined, setJoined] = createSignal(isCalm());

    onMount(() => {
        comeIn(face, 0, "scale(0.7)", 420);
        comeIn(words, 260);
        feedback("score");
        const timers = [setTimeout(() => setReady(true), READY), setTimeout(() => setJoined(true), APART)];
        onCleanup(() => timers.forEach(clearTimeout));
    });

    onPageKey((event) => {
        if (event.key === "Escape" && ready()) {
            event.preventDefault();
            props.onDone();
        }
    });

    return (
        <main class={styles.page} data-joined={joined() || undefined}>
            <div class={styles.middle}>
                <div class={styles.stage} aria-hidden="true">
                    <div class={styles.glow} />
                    <Hundred />
                    <div ref={face} class={styles.face}>
                        <ChunkFace
                            chunk={props.chunk}
                            state="now"
                            parts={partsOf(props.plans, props.chunk, () => 1)}
                            apart={!joined()}
                        />
                    </div>
                </div>
                <div ref={words} class={styles.words}>
                    <h1>{props.words.title}</h1>
                    <p>{props.words.text}</p>
                    <Show when={props.words.note}>{(note) => <p class={styles.note}>{note()}</p>}</Show>
                </div>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}

/** A dot for each digit, in a circle. Light runs over all of them once, the way the pass will. */
function Hundred() {
    return (
        <svg class={styles.hundred} viewBox="-70 -70 140 140" aria-hidden="true">
            <mask id="offer-lap" maskUnits="userSpaceOnUse" x="-70" y="-70" width="140" height="140">
                <circle class={styles.lap} r="64" pathLength="100" />
            </mask>
            {/* A circle starts at its right, and a lap at the top. */}
            <g transform="rotate(-90)">
                <circle class={styles.dots} r="64" pathLength="100" />
                <g mask="url(#offer-lap)">
                    <circle class={styles.lit} r="64" pathLength="100" />
                </g>
            </g>
        </svg>
    );
}
