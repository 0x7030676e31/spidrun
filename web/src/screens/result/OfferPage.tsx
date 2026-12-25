import type { PiDigits, Plans } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { comeIn } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { onPageKey } from "../../ui/onKey";
import { ChunkFace, partsOf } from "../learn/Node";
import { Actions } from "./Actions";
import { type Aura, aura } from "./aura";
import styles from "./ChunkPage.module.scss";
import type { PageWords, ResultProps } from "./endings";

/** The sections are seen side by side, they slide together, and the chunk says what is left. In ms. */
const SEEN = 780;
const JOIN = 440;
const SAID = 480;

interface OfferPageProps extends ResultProps {
    words: PageWords;
    chunk: number;
    plans: Plans;
    pi: PiDigits;
}

/** Every section of a chunk is done: they become one piece, to type in one go. */
export function OfferPage(props: OfferPageProps) {
    const show = startShow();
    const [isOne, setOne] = createSignal(show.isFast);
    const [waits, setWaits] = createSignal(show.isFast);
    const [ready, setReady] = createSignal(show.isFast);
    let around!: HTMLDivElement;
    let face!: HTMLDivElement;
    let words!: HTMLDivElement;
    let sections!: HTMLDivElement;
    let back: Aura | undefined;

    const run = async (): Promise<void> => {
        await show.rest(SEEN);
        setOne(true);
        await show.rest(JOIN);
        setWaits(true);
        feedback("score");

        if (!show.isFast) {
            face.animate(
                [
                    { transform: "scale(0.95)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
                    { transform: "scale(1.06)", offset: 0.4, easing: "ease-in-out" },
                    { transform: "none" },
                ],
                { duration: 460 },
            );
        }

        await show.rest(SAID);
        setReady(true);
    };

    onMount(() => {
        back = aura(around, props.pi.slice(1, 400), face.clientWidth / 2, 3);
        comeIn(face, 0, "scale(0.86)", 320);
        comeIn(words, 60, "translateY(16px)", 380);
        comeIn(sections, 140, "translateY(16px)", 380);
        void run();
        onCleanup(() => {
            back?.stop();
            show.stop();
        });
    });

    onPageKey((event) => {
        if (!["Enter", " ", "Escape"].includes(event.key)) {
            return;
        }

        if (!ready()) {
            event.preventDefault();
            show.hurry();
        } else if (event.key === "Escape") {
            event.preventDefault();
            props.onDone();
        }
    });

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main class={styles.page} data-said onClick={() => show.hurry()}>
            <div class={styles.wash} />
            <div class={`${styles.middle} ${styles.offer}`}>
                <div class={styles.stage}>
                    <div class={styles.sky} aria-hidden="true">
                        <div ref={around} class={styles.around} />
                    </div>
                    <div ref={face} class={styles.face} aria-hidden="true">
                        <ChunkFace chunk={props.chunk} state="now" waits={waits()} />
                    </div>
                </div>
                <div class={styles.say}>
                    <div
                        ref={sections}
                        class={styles.sections}
                        data-one={isOne() || undefined}
                        aria-hidden="true"
                    >
                        <For each={partsOf(props.plans, props.chunk, () => 1)}>
                            {({ digits }) => <i style={{ "flex-grow": digits }} />}
                        </For>
                    </div>
                    <div ref={words}>
                        <h1>{props.words.title}</h1>
                        <p>{props.words.text}</p>
                        <Show when={props.words.note}>{(note) => <p class={styles.note}>{note()}</p>}</Show>
                    </div>
                </div>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
