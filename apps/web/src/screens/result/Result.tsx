import type { PiDigits } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";

import type { Outcome } from "../../account/account";
import { feedback } from "../../lib/feedback";
import { count, duration, pace } from "../../lib/format";
import { part, play, settle, smooth } from "../../lib/timeline";
import { Button } from "../../ui/Button";
import { TimerIcon } from "../../ui/icons";
import { onKey } from "../../ui/onKey";
import { Rho } from "../../ui/Rho";
import { arch } from "./arch";
import styles from "./Result.module.scss";

/** When the whole number stands, and when everything under it does. */
const LANDED = 1500;
const LENGTH = LANDED + 1140;
/** More digits than the two rows hold are never drawn. */
const DRAWN = 49;

/** Lifts something into its place, from `start` for `span` ms. */
function rise(el: HTMLElement, ms: number, start: number, span: number, from = 18): void {
    const k = part(ms, start, span);
    el.style.opacity = String(smooth(Math.min(1, k * 1.6)));
    el.style.transform = `translateY(${from * (1 - settle(k))}px)`;
}

interface ResultProps {
    outcome: Outcome;
    pi: PiDigits;
    unsaved: boolean;
    onSaveAgain: () => void;
    onAgain: () => void;
    onDone: () => void;
}

/** The end of a run. It only counts up to what was already saved, so hurrying or closing it changes nothing. */
export function Result(props: ResultProps) {
    const { session, run, before, after } = props.outcome;
    const reached = session.reached;
    const best = before.best.ranked;
    const isBest = after.best.ranked > best;
    const digits = reached > 0 ? props.pi.slice(1, Math.min(reached, DRAWN)) : "";
    const places = [...count(reached)];
    const [played, setPlayed] = createSignal(false);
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

    onKey((event) => {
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
        <main class={styles.page} onClick={() => hurry()}>
            <div class={styles.middle}>
                <div class={styles.arch} aria-hidden="true">
                    <canvas ref={canvas} />
                    <div ref={rho} class={styles.rho}>
                        <Rho mood={isBest ? "cheer" : "running"} />
                    </div>
                </div>
                <output
                    class={styles.total}
                    style={{ "--fit": `${98 / (places.length * 0.56)}cqw` }}
                    aria-label={`${count(reached)} ${reached === 1 ? "digit" : "digits"}`}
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
                <h1 ref={title} data-best={isBest || undefined}>
                    {isBest ? "New best!" : reached === 1 ? "digit" : "digits"}
                </h1>
                <p ref={note}>
                    {!isBest
                        ? best > 0 && `Your best is ${count(best)}.`
                        : best > 0
                          ? `${count(reached - best)} more than before.`
                          : "Your first one counts."}
                </p>
                <div ref={facts} class={styles.facts}>
                    <Show when={run?.ms}>
                        {(ms) => (
                            <>
                                <span>
                                    <TimerIcon />
                                    <b>{duration(ms())}</b>
                                </span>
                                <span>
                                    <b>{pace(reached, ms())}</b> digits/s
                                </span>
                            </>
                        )}
                    </Show>
                </div>
            </div>
            <div class={styles.foot} data-ready={played() || undefined} inert={!played()}>
                <Show when={props.unsaved}>
                    <p role="alert">
                        This run isn't saved yet. The device may be out of space.
                        <button type="button" onClick={() => props.onSaveAgain()}>
                            Save again
                        </button>
                    </p>
                </Show>
                <Button kind="main" onClick={() => props.onAgain()}>
                    Play again
                </Button>
                <Button kind="quiet" onClick={() => props.onDone()}>
                    Done
                </Button>
            </div>
        </main>
    );
}
