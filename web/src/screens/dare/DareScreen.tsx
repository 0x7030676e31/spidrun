import { type Challenge, whoOf } from "@spidrun/core";
import { createSignal, onCleanup, onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { play, settle } from "../../lib/timeline";
import { Button } from "../../ui/Button";
import { CloseIcon } from "../../ui/icons";
import { onEscape } from "../../ui/onKey";
import { Rho } from "../../ui/Rho";
import styles from "./DareScreen.module.scss";

const COUNT_FROM = 460;
const COUNT_FOR = 600;

interface DareScreenProps {
    challenge: Challenge;
    onTake: () => void;
    /** It goes on waiting. */
    onClose: () => void;
    /** For good. Missing when the link was only just opened. */
    onDrop?: () => void;
}

/** What a friend's link opens: how far they got, and a run to beat it. */
export function DareScreen(props: DareScreenProps) {
    const isHard = () => props.challenge.mode === "mercy";
    const [shown, setShown] = createSignal(isCalm() ? props.challenge.digits : 0);
    let rho!: HTMLDivElement;
    let who!: HTMLParagraphElement;
    let number!: HTMLOutputElement;
    let words!: HTMLParagraphElement;
    let foot!: HTMLDivElement;

    onEscape(() => props.onClose());

    onMount(() => {
        foot.querySelector("button")?.focus({ preventScroll: true });

        if (isCalm()) {
            return;
        }

        rho.animate(
            [
                { opacity: 0, transform: "translateX(-60vw)" },
                { opacity: 1, transform: "translateX(10px) rotate(3deg)", offset: 0.7 },
                { transform: "none" },
            ],
            { duration: 620, delay: 80, fill: "backwards", easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
        );
        number.animate(
            [
                { opacity: 0, transform: "scale(0.7)" },
                { opacity: 1, transform: "scale(1.06)", offset: 0.6 },
                { transform: "none" },
            ],
            { duration: 620, delay: COUNT_FROM, fill: "backwards", easing: "ease-out" },
        );
        comeIn(who, 420);
        comeIn(words, 620);
        comeIn(foot, 760);

        const show = play(
            COUNT_FROM + COUNT_FOR,
            (ms) =>
                setShown(
                    Math.round(props.challenge.digits * settle(Math.max(0, ms - COUNT_FROM) / COUNT_FOR)),
                ),
            () => setShown(props.challenge.digits),
        );
        onCleanup(show.stop);
    });

    return (
        <main class={styles.page} data-hard={isHard() || undefined}>
            <button type="button" class={styles.close} aria-label="Close" onClick={() => props.onClose()}>
                <CloseIcon />
            </button>
            <div class={styles.middle}>
                <div ref={rho} class={styles.rho}>
                    <Rho mood={isHard() ? "angry" : "running"} />
                </div>
                <h1
                    aria-label={`${whoOf(props.challenge)} typed ${count(props.challenge.digits)} ${props.challenge.digits === 1 ? "digit" : "digits"} of pi from memory`}
                >
                    <span ref={who} class={styles.who}>
                        {whoOf(props.challenge)} typed
                    </span>
                    <output
                        ref={number}
                        class={styles.number}
                        style={{ "--signs": count(props.challenge.digits).length }}
                    >
                        {count(shown())}
                    </output>
                </h1>
                <p ref={words}>
                    {props.challenge.digits === 1 ? "digit" : "digits"} of pi from memory
                    {isHard() ? " in No Mercy, where one mistake ends it" : ""}. Can you beat it?
                </p>
            </div>
            <div ref={foot} class={styles.foot}>
                <Button kind="main" onClick={() => props.onTake()}>
                    Take it on
                </Button>
                <Show when={props.onDrop}>
                    {(drop) => (
                        <Button kind="quiet" onClick={() => drop()()}>
                            Remove it
                        </Button>
                    )}
                </Show>
            </div>
        </main>
    );
}
