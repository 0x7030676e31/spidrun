import type { PiDigits, Plans } from "@spidrun/core";
import { createSignal, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { comeIn, isCalm } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { onPageKey } from "../../ui/onKey";
import { ChunkFace, partsOf } from "../learn/Node";
import { type ReadyPhase, readyLook } from "../learn/Ready";
import { Actions } from "./Actions";
import { type Aura, aura } from "./aura";
import styles from "./ChunkPage.module.scss";
import { closeIn, swell } from "./chunkMoves";
import type { PageWords, ResultProps } from "./endings";
import { Facts } from "./Facts";

/** The last section fills its arc, and the ends of all of them meet. In ms, like the ring itself. */
const FILL = 1240;
/** From the chunk being ready to the buttons. */
const SAID = 1000;

interface OfferPageProps extends ResultProps {
    words: PageWords;
    chunk: number;
    /** The section that was just finished, or null when all of them were done before. */
    section: number | null;
    plans: Plans;
    pi: PiDigits;
}

/** Every section of a chunk is done: its ring closes, and the chunk is ready for all hundred digits in one go. */
export function OfferPage(props: OfferPageProps) {
    const show = startShow();
    const [filled, setFilled] = createSignal(show.isFast || props.section === null);
    const [phase, setPhase] = createSignal<ReadyPhase>(show.isFast ? "waiting" : "coming");
    const [ready, setReady] = createSignal(show.isFast);
    let around!: HTMLDivElement;
    let face!: HTMLDivElement;
    let title!: HTMLHeadingElement;
    let words!: HTMLDivElement;
    let facts!: HTMLDivElement;
    let back: Aura | undefined;

    const parts = () =>
        partsOf(props.plans, props.chunk, () => 1).map((part, i) =>
            i === props.section && !filled() ? { ...part, done: 0 } : part,
        );

    const run = async (): Promise<void> => {
        await show.rest(620);

        if (!filled()) {
            setFilled(true);
            await show.rest(FILL);
        }

        // With this look the ring is what waits, so it stays.
        if (readyLook() !== "ring") {
            await closeIn(face, show);
        }

        setPhase("waiting");
        feedback("score");

        if (!show.isFast) {
            swell(face, 1.1);
            comeIn(title, 200, "translateY(22px)", 480);
            comeIn(words, 340, "translateY(16px)", 460);
            comeIn(facts, 520, "translateY(16px)", 460);
        }

        await show.rest(SAID);
        setReady(true);
    };

    onMount(() => {
        back = aura(around, props.pi.slice(1, 400), face.clientWidth / 2, 3);
        comeIn(face, 0, "scale(0.7)", 420);

        if (!isCalm()) {
            void run();
        }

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
        <main class={styles.page} data-said={phase() === "waiting" || undefined} onClick={() => show.hurry()}>
            <div class={styles.wash} />
            <div class={styles.middle}>
                <div class={styles.stage}>
                    <div class={styles.sky} aria-hidden="true">
                        <div ref={around} class={styles.around} />
                    </div>
                    <div ref={face} class={styles.face} aria-hidden="true">
                        <ChunkFace chunk={props.chunk} state="now" parts={parts()} ready={phase()} />
                    </div>
                </div>
                <div class={styles.say}>
                    <h1 ref={title}>{props.words.title}</h1>
                    <div ref={words}>
                        <p>{props.words.text}</p>
                        <Show when={props.words.note}>{(note) => <p class={styles.note}>{note()}</p>}</Show>
                    </div>
                    <div ref={facts}>
                        <Facts outcome={props.outcome} />
                    </div>
                </div>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
