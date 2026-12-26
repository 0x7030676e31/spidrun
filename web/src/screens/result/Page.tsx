import { createSignal, type JSX, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { comeIn, isCalm } from "../../lib/motion";
import { Actions } from "./Actions";
import type { PageWords, ResultProps } from "./endings";
import { Facts } from "./Facts";
import { onResultKeys } from "./keys";
import styles from "./Page.module.scss";

/** When the buttons can be pressed, so a digit typed too much never presses one. */
const READY = 620;

interface PageProps extends ResultProps {
    words: PageWords;
    art: JSX.Element;
    /** The numbers of the session were on the page before. */
    plain?: boolean;
    /** Under the words. */
    children?: JSX.Element;
}

/** A result in a few words under a picture. */
export function Page(props: PageProps) {
    let art!: HTMLDivElement;
    let words!: HTMLDivElement;
    let facts!: HTMLDivElement;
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
        comeIn(facts, 420);
        feedback("score");
        const timer = setTimeout(() => setReady(true), READY);
        onCleanup(() => clearTimeout(timer));
    });

    onResultKeys(
        ready,
        () => setReady(true),
        () => props.onDone(),
    );

    return (
        <main class={styles.page}>
            <div class={styles.middle}>
                <div ref={art} class={styles.art}>
                    {props.art}
                </div>
                <div ref={words} class={styles.words}>
                    <h1>{props.words.title}</h1>
                    <p>{props.words.text}</p>
                    {props.children}
                </div>
                <div ref={facts} class={styles.facts}>
                    {props.plain ? null : <Facts outcome={props.outcome} />}
                </div>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
