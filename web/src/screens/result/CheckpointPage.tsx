import { CHECKPOINT_EVERY, CHUNK, checkpointChest, type PiDigits } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { ChunkFace, DiamondFace } from "../learn/Node";
import { Actions } from "./Actions";
import styles from "./CheckpointPage.module.scss";
import { type ChestProps, chestFirst } from "./chestFirst";
import type { PageWords, ResultProps } from "./endings";
import { Facts } from "./Facts";
import { Gifts } from "./Gifts";
import { onResultKeys } from "./keys";
import { type Thousand, thousand } from "./thousand";

const DIGITS = CHECKPOINT_EVERY * CHUNK;
/** Until the first chunk goes, and how long one is on its way, in ms. */
const SEEN = 760;
const FLIGHT = 300;
/** From one chunk to the next: slow at first, so it is understood, then faster and faster. */
const FIRST_BEAT = 330;
const LAST_BEAT = 110;
/** Everything holds its breath. */
const HUSH = 520;

interface CheckpointPageProps extends ResultProps, ChestProps {
    index: number;
    words: PageWords;
    pi: PiDigits;
}

/** A thousand digits: the ten chunks go into the checkpoint one by one, all of their digits fill the page, and it bursts. */
export function CheckpointPage(props: CheckpointPageProps) {
    const { index } = props;
    const before = index * DIGITS;
    const chunks = Array.from({ length: CHECKPOINT_EVERY }, (_, i) => index * CHECKPOINT_EVERY + i + 1);
    const chest = checkpointChest(index);
    const { actions, goOn } = chestFirst(props, chest);
    const show = startShow();
    /** How many chunks are in it. */
    const [filled, setFilled] = createSignal(show.isFast ? CHECKPOINT_EVERY : 0);
    const [passed, setPassed] = createSignal(show.isFast);
    const [ready, setReady] = createSignal(show.isFast);
    const label = () => (passed() ? `${count(index + 1)}K` : count(before + filled() * CHUNK));
    let canvas!: HTMLCanvasElement;
    let prop!: HTMLDivElement;
    let title!: HTMLHeadingElement;
    let say!: HTMLDivElement;
    let words!: HTMLDivElement;
    let gifts!: HTMLDivElement;
    const stones: HTMLElement[] = [];
    let field: Thousand | undefined;

    /** One chunk goes in, and what is in it comes out. */
    const takeIn = async (stone: HTMLElement): Promise<void> => {
        stone.animate(
            [
                { translate: "var(--x) var(--y)", scale: "var(--small)", easing: "ease-out" },
                {
                    translate: "calc(var(--x) * 1.12) calc(var(--y) * 1.12)",
                    scale: "calc(var(--small) * 1.08)",
                    offset: 0.34,
                    easing: "cubic-bezier(0.6, 0, 0.9, 0.6)",
                },
                { translate: "0 0", scale: "calc(var(--small) * 0.6)" },
            ],
            { duration: FLIGHT, fill: "forwards" },
        );
        await show.rest(FLIGHT);
        stone.style.visibility = "hidden";
        setFilled(filled() + 1);

        if (!show.isFast) {
            field?.pour();
            feedback("knock");
            prop.animate(
                [{ transform: "none" }, { transform: "scale(1.09)", offset: 0.3 }, { transform: "none" }],
                { duration: 260, easing: "ease-out" },
            );
        }
    };

    const burst = (): void => {
        setPassed(true);
        field?.burst();
        feedback("open");

        if (show.isFast) {
            return;
        }

        prop.animate(
            [
                { transform: "scale(0.84)", easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" },
                { transform: "translateY(-14px) scale(1.3)", offset: 0.24, easing: "ease-in-out" },
                { transform: "translateY(3px) scale(0.96)", offset: 0.62, easing: "ease-in-out" },
                { transform: "none" },
            ],
            { duration: 980 },
        );
        prop.animate({ filter: ["brightness(1.35)", "none"] }, { duration: 640, easing: "ease-out" });
        comeIn(title, 420, "translateY(26px) scale(0.86)", 480);
        comeIn(words, 640, "translateY(16px)", 420);
        comeIn(gifts, 860, "translateY(26px) scale(0.6)", 440);
    };

    const run = async (): Promise<void> => {
        await show.rest(SEEN);
        const flights: Promise<void>[] = [];

        for (const [i, stone] of stones.entries()) {
            flights.push(takeIn(stone));
            await show.rest(FIRST_BEAT + (LAST_BEAT - FIRST_BEAT) * (i / (stones.length - 1)) ** 0.7);
        }

        await Promise.all(flights);
        await show.rest(300);

        if (!show.isFast) {
            field?.gather(HUSH);
            prop.animate([{ transform: "none" }, { transform: "scale(0.84)" }], {
                duration: HUSH,
                easing: "ease-in",
                fill: "forwards",
            });
        }

        await show.rest(HUSH);

        for (const animation of prop.getAnimations()) {
            animation.cancel();
        }

        burst();
        await show.rest(1300);
        setReady(true);
    };

    onMount(() => {
        const digits = props.pi.slice(before + 1, before + DIGITS);
        field = thousand(canvas, prop, say, digits, CHECKPOINT_EVERY);
        comeIn(prop, 0, "scale(0.8)", 360);

        for (const [i, stone] of stones.entries()) {
            if (!show.isFast) {
                stone.animate(
                    [
                        { opacity: 0, scale: 0.1 },
                        { opacity: 1, scale: "calc(var(--small) * 1.1)", offset: 0.65 },
                        { scale: "var(--small)" },
                    ],
                    { duration: 340, delay: 140 + 34 * i, fill: "backwards", easing: "ease-out" },
                );
            }
        }

        void run();
        onCleanup(() => {
            field?.stop();
            show.stop();
        });
    });

    onResultKeys(
        ready,
        () => show.hurry(),
        () => props.onDone(),
        () => props.opening,
    );

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main class={styles.page} data-passed={passed() || undefined} onClick={() => show.hurry()}>
            <canvas ref={canvas} class={styles.field} />
            <div class={styles.middle}>
                <div class={styles.stage} aria-hidden="true">
                    <div ref={prop} class={styles.prop}>
                        <DiamondFace label={label()} state={passed() ? "done" : "locked"} />
                        <span
                            class={styles.fill}
                            style={{ "--filled": filled() / CHECKPOINT_EVERY }}
                            data-over={passed() || undefined}
                        >
                            <DiamondFace label={label()} state="now" />
                        </span>
                    </div>
                    <For each={chunks}>
                        {(chunk, i) => (
                            <span
                                ref={(el) => stones.push(el)}
                                class={styles.stone}
                                style={{ "--turn": i() / CHECKPOINT_EVERY }}
                            >
                                <ChunkFace
                                    chunk={chunk}
                                    state="done"
                                    medal={props.outcome.after.medals[chunk - 1]?.medal}
                                />
                            </span>
                        )}
                    </For>
                </div>
                <div ref={say} class={styles.say}>
                    <h1 ref={title}>{props.words.title}</h1>
                    <div ref={words}>
                        <p>{props.words.text}</p>
                        <Facts outcome={props.outcome} />
                    </div>
                    <Gifts ref={(el) => (gifts = el)} coins={0} chests={[chest.tier]} />
                </div>
            </div>
            <Actions {...props} actions={actions()} onDone={goOn} ready={ready()} />
        </main>
    );
}
