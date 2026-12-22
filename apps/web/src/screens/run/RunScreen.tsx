import type { KeyEffect, PiDigits, Session } from "@spidrun/core";
import { createMemo, createSignal, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count, duration, pace } from "../../lib/format";
import { Button } from "../../ui/Button";
import { CloseIcon, HeartIcon } from "../../ui/icons";
import { onKey } from "../../ui/onKey";
import { Sheet } from "../../ui/Sheet";
import { Keypad } from "./Keypad";
import styles from "./RunScreen.module.scss";
import { Tape } from "./Tape";

const HEARTS = 3;
/** Digits in a row without a slip from which the count glows, a little more each time. */
const GLOWS = [25, 50, 100];
/** Pace means nothing before this. */
const PACE_AFTER = 2000;

interface RunScreenProps {
    session: Session;
    pi: PiDigits;
    now: () => number;
    /** The run has ended and its result is about to take over. */
    leaving: boolean;
    onDigit: (digit: number) => KeyEffect;
    onEnd: () => void;
}

export function RunScreen(props: RunScreenProps) {
    const [wrong, setWrong] = createSignal<number | null>(null);
    const [down, setDown] = createSignal<number | null>(null);
    const [asking, setAsking] = createSignal(false);
    const [passed, setPassed] = createSignal(0);
    const typed = () => props.session.reached - props.session.from + 1;
    const lives = () => props.session.lives ?? 0;
    const inRow = () => props.session.reached - (props.session.slips.at(-1) ?? props.session.from) + 1;
    const glow = createMemo(() => GLOWS.filter((digits) => inRow() >= digits).length);

    const tick = (): void => {
        const { startedAt, endedAt } = props.session;

        setPassed(startedAt === null ? 0 : (endedAt ?? props.now()) - startedAt);
    };

    onMount(() => {
        const timer = setInterval(tick, 200);
        onCleanup(() => clearInterval(timer));
    });

    const type = (digit: number): void => {
        const effect = props.onDigit(digit);

        if (effect !== "ignored") {
            setWrong(effect === "wrong" ? digit : null);
        }

        if (effect === "wrong") {
            feedback("wrong");
        }
    };

    const leave = (): void => {
        if (props.session.startedAt === null) {
            props.onEnd();
        } else if (props.session.endedAt === null) {
            setAsking(true);
        }
    };

    onKey((event) => {
        if (asking() || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        if (event.key === "Escape") {
            event.preventDefault();
            leave();
        } else if (/^\d$/.test(event.key) && !event.repeat) {
            event.preventDefault();
            setDown(Number(event.key));
            type(Number(event.key));
        }
    });

    onMount(() => {
        const lift = (): void => {
            setDown(null);
        };

        window.addEventListener("keyup", lift);
        onCleanup(() => window.removeEventListener("keyup", lift));
    });

    return (
        <main class={styles.run} data-leaving={props.leaving || undefined}>
            <header class={styles.bar}>
                <button type="button" class={styles.close} aria-label="Leave" onClick={leave}>
                    <CloseIcon />
                </button>
                <output class={styles.count} aria-live="off">
                    <b data-glow={glow()}>{count(typed())}</b>
                    <span>{typed() === 1 ? "digit" : "digits"}</span>
                </output>
                <div class={styles.pace}>
                    <time>{duration(passed())}</time>
                    <Show when={passed() > PACE_AFTER}>
                        <span>{pace(typed(), passed())}/s</span>
                    </Show>
                </div>
                <div class={styles.hearts} role="img" aria-label={`${lives()} of ${HEARTS} lives left`}>
                    {Array.from({ length: HEARTS }, (_, i) => (
                        <span data-lost={i >= lives() || undefined}>
                            <HeartIcon />
                        </span>
                    ))}
                </div>
            </header>
            <Tape session={props.session} pi={props.pi} wrong={wrong()} />
            <div class={styles.hold}>
                <Keypad down={down()} onDigit={type} />
            </div>
            <Show when={asking() && !props.leaving}>
                <Sheet title="End this run?" onClose={() => setAsking(false)}>
                    <p>It counts up to here.</p>
                    <Button kind="main" onClick={() => setAsking(false)}>
                        Keep going
                    </Button>
                    <Button
                        kind="quiet"
                        onClick={() => {
                            setAsking(false);
                            props.onEnd();
                        }}
                    >
                        End run
                    </Button>
                </Sheet>
            </Show>
        </main>
    );
}
