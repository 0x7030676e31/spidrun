import type { PiDigits } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { part, play, settle, smooth } from "../../lib/timeline";
import { SendIcon } from "../../ui/icons";
import { onPageKey } from "../../ui/onKey";
import { Rho } from "../../ui/Rho";
import { SendSheet } from "../dare/SendSheet";
import { Actions } from "./Actions";
import { arch, DRAWN } from "./arch";
import type { ResultProps, TallyWords } from "./endings";
import { Facts } from "./Facts";
import styles from "./Tally.module.scss";

/** When the whole number stands, and when everything under it does. */
const LANDED = 1500;
const LENGTH = LANDED + 1140;

/** Lifts something into its place, from `start` for `span` ms. */
function rise(el: HTMLElement, ms: number, start: number, span: number, from = 18): void {
    const k = part(ms, start, span);
    el.style.opacity = String(smooth(Math.min(1, k * 1.6)));
    el.style.transform = `translateY(${from * (1 - settle(k))}px)`;
}

/** A count of digits as the reward: a ranked run, or what was already known. It only counts up to what was already saved, so hurrying or closing it changes nothing. */
export function Tally(props: ResultProps & { words: TallyWords; pi: PiDigits }) {
    const { words, outcome } = props;
    const digits = words.spans
        .map(([from, to]) => (to < from ? "" : props.pi.slice(Math.max(from, to - DRAWN + 1), to)))
        .join("")
        .slice(-DRAWN);
    const { next } = words;
    const text = [
        words.text,
        next !== undefined && next <= props.pi.length ? `Digit ${count(next)} is ${props.pi.at(next)}.` : "",
    ]
        .filter(Boolean)
        .join(" ");
    const places = [...count(words.digits)];
    const [played, setPlayed] = createSignal(false);
    const [sending, setSending] = createSignal(false);
    const reels: HTMLElement[] = [];
    let canvas!: HTMLCanvasElement;
    let rho!: HTMLDivElement;
    let title!: HTMLHeadingElement;
    let note!: HTMLParagraphElement;
    let facts!: HTMLDivElement;
    let hurry = (): void => {};

    onMount(() => {
        const drawArch = arch(canvas, digits);
        let landed = false;

        const draw = (ms: number): void => {
            drawArch(ms);
            rise(rho, ms, 90, 790, 46);
            rise(title, ms, LANDED - 20, 500);
            rise(note, ms, LANDED + 180, 520);
            rise(facts, ms, LANDED + 480, 540);

            for (const [i, reel] of reels.entries()) {
                const k = part(ms, 390 + (360 * i) / Math.max(1, reels.length - 1), 820);
                reel.style.transform = `translateY(${0.76 * (1 - settle(part(k, 0.26, 0.74)))}em)`;
                reel.style.opacity = String(smooth(part(k, 0.26, 0.34)));
            }

            if (!landed && ms >= LANDED) {
                landed = true;
                feedback("score");
            }
        };

        const show = play(LENGTH, draw, () => setPlayed(true));
        hurry = show.finish;
        onCleanup(show.stop);
    });

    onPageKey((event) => {
        if (!["Enter", " ", "Escape"].includes(event.key)) {
            return;
        }

        if (!played()) {
            event.preventDefault();
            hurry();
        } else if (event.key === "Escape") {
            event.preventDefault();
            props.onDone();
        }
    });

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main class={styles.page} data-angry={words.mood === "angry" || undefined} onClick={() => hurry()}>
            <Show when={words.sends}>
                {(run) => (
                    <>
                        <button
                            type="button"
                            class={styles.send}
                            data-ready={played() || undefined}
                            inert={!played()}
                            aria-label="Challenge a friend"
                            onClick={() => setSending(true)}
                        >
                            <SendIcon />
                        </button>
                        <SendSheet open={sending()} run={run()} onClose={() => setSending(false)} />
                    </>
                )}
            </Show>
            <div class={styles.middle}>
                <div class={styles.arch} aria-hidden="true">
                    <canvas ref={canvas} />
                    <div ref={rho} class={styles.rho}>
                        <Rho mood={words.mood ?? (words.isGreat ? "cheer" : "running")} />
                    </div>
                </div>
                <output
                    class={styles.total}
                    style={{ "--fit": `${98 / (places.length * 0.56)}cqw` }}
                    aria-label={`${count(words.digits)} ${words.digits === 1 ? "digit" : "digits"}`}
                    data-stat="reached"
                >
                    <For each={places}>
                        {(place, i) => (
                            <span
                                ref={(el) => {
                                    reels[i()] = el;
                                }}
                                aria-hidden="true"
                            >
                                {place}
                            </span>
                        )}
                    </For>
                </output>
                <h1
                    ref={title}
                    data-best={words.isGreat || undefined}
                    style={{ "--fit": `${100 / (words.title.length * 0.58)}cqw` }}
                >
                    {words.title}
                </h1>
                <p ref={note}>{text}</p>
                <div ref={facts} class={styles.facts}>
                    <Facts outcome={outcome} isIn={played()} />
                </div>
            </div>
            <Actions {...props} ready={played()} />
        </main>
    );
}
