import { createSignal, type JSX, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { comeIn, isCalm } from "../../lib/motion";
import { onPageKey } from "../../ui/onKey";
import { Actions } from "./Actions";
import type { PageWords, ResultProps } from "./endings";
import { Facts } from "./Facts";
import styles from "./Page.module.scss";

/** When the buttons can be pressed, so a digit typed too much never presses one. */
const READY = 620;

interface PageProps extends ResultProps {
    words: PageWords;
    art: JSX.Element;
    /** It is about what comes next, so it doesn't say how the session went. */
    isNext?: boolean;
}

/** A result in a few words under a picture. */
export function Page(props: PageProps) {
    let art!: HTMLDivElement;
    let words!: HTMLDivElement;
    let facts: HTMLDivElement | undefined;
    const [ready, setReady] = createSignal(isCalm());

    onMount(() => {
        if (!isCalm()) {
            art.animate(
                [
                    { opacity: 0, transform: "translateY(36px) scale(0.78)" },
                    { opacity: 1, transform: "translateY(-8px) scale(1.03)", offset: 0.55 },
                    { transform: "scale(1.02, 0.97)", offset: 0.78 },
                    { transform: "none" },
                ],
                { duration: 640, fill: "backwards", easing: "ease-out" },
            );
        }

        comeIn(words, 260);

        if (facts) {
            comeIn(facts, 420);
        }

        feedback("score");
        const timer = setTimeout(() => setReady(true), READY);
        onCleanup(() => clearTimeout(timer));
    });

    onPageKey((event) => {
        if (event.key === "Escape" && ready()) {
            event.preventDefault();
            props.onDone();
        }
    });

    return (
        <main class={styles.page}>
            <div class={styles.middle}>
                <div ref={art} class={styles.art}>
                    {props.art}
                </div>
                <div ref={words} class={styles.words}>
                    <h1>{props.words.title}</h1>
                    <p>{props.words.text}</p>
                    <Show when={props.words.note}>{(note) => <p class={styles.note}>{note()}</p>}</Show>
                </div>
                <Show when={!props.isNext}>
                    <div ref={facts} class={styles.facts}>
                        <Facts outcome={props.outcome} />
                    </div>
                </Show>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
