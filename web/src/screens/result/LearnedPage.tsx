import { type Chest, type PiDigits, passChest } from "@spidrun/core";
import { createSignal, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { metalOf } from "../../lib/medalLook";
import { comeIn } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { whenChanged } from "../../lib/whenChanged";
import { onPageKey } from "../../ui/onKey";
import { ChunkFace } from "../learn/Node";
import { Actions } from "./Actions";
import { type Aura, aura } from "./aura";
import styles from "./ChunkPage.module.scss";
import type { Action, ResultProps } from "./endings";
import { Facts } from "./Facts";
import { Gifts } from "./Gifts";
import { Seating, takeSeat } from "./Seating";

/** It is first seen as it was on the path, in ms. */
const SEEN = 520;
const [BRONZE] = metalOf("bronze");
const OPEN: readonly Action[] = [{ label: "Open the chest" }];

interface LearnedPageProps extends ResultProps {
    chunk: number;
    text: string;
    pi: PiDigits;
    /** Those that aren't opened yet. */
    chests: readonly Chest[];
    onChests: (chests: readonly Chest[]) => void;
    /** One is being opened in front of the page. */
    opening: boolean;
}

/** A chunk is learned: its button falls into a bronze seat, the way the path shows it from now on. */
export function LearnedPage(props: LearnedPageProps) {
    const show = startShow();
    const [learned, setLearned] = createSignal(show.isFast);
    const [ready, setReady] = createSignal(show.isFast);
    let around!: HTMLDivElement;
    let face!: HTMLDivElement;
    let seating: HTMLSpanElement | undefined;
    let light!: HTMLSpanElement;
    let title!: HTMLHeadingElement;
    let gifts!: HTMLDivElement;
    let words!: HTMLDivElement;
    let back: Aura | undefined;

    const chest = passChest(props.chunk);
    const waits = () => props.chests.some(({ id }) => id === chest.id);
    const [asked, setAsked] = createSignal(false);

    /** It hits the bottom of its seat, and that sets off everything else. */
    const hit = (): void => {
        face.animate(
            [
                { transform: "translateY(7px) scale(1.05, 0.93)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
                { transform: "translateY(-5px) scale(1.05, 1.07)", offset: 0.34, easing: "ease-in-out" },
                { transform: "translateY(1px) scale(0.99)", offset: 0.7, easing: "ease-in-out" },
                { transform: "none" },
            ],
            { duration: 620 },
        );
        light.animate({ opacity: [0.6, 0] }, { duration: 420, easing: "ease-out" });
        back?.burst(BRONZE);
        feedback("level");
        comeIn(title, 60, "translateY(22px)", 440);
        comeIn(words, 170, "translateY(16px)", 420);
        comeIn(gifts, 300, "translateY(26px) scale(0.6)", 440);
    };

    const run = async (): Promise<void> => {
        await show.rest(SEEN);

        if (seating) {
            await takeSeat(seating, show);
        }

        setLearned(true);

        if (!show.isFast) {
            hit();
            await show.rest(640);
        }

        setReady(true);
    };

    onMount(() => {
        const first = (props.chunk - 1) * 100 + 1;
        back = aura(around, props.pi.slice(first, first + 99), face.clientWidth / 2, 3);
        comeIn(face, 0, "scale(0.86)", 320);
        void run();
        onCleanup(() => {
            back?.stop();
            show.stop();
        });
    });

    const goOn = (): void => {
        if (waits() && !asked()) {
            setAsked(true);
            props.onChests([chest]);
        } else {
            props.onDone();
        }
    };

    // Opened, there is nothing left to do here.
    whenChanged(
        () => props.opening,
        (isOpening) => {
            if (!isOpening && asked() && !waits()) {
                props.onDone();
            }
        },
    );

    onPageKey((event) => {
        if (props.opening) {
            return;
        }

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
        <main
            class={styles.page}
            data-said={learned() || undefined}
            data-learned={learned() || undefined}
            onClick={() => show.hurry()}
        >
            <div class={styles.wash} />
            <div class={styles.middle}>
                <div class={styles.stage}>
                    <div class={styles.sky} aria-hidden="true">
                        <div ref={around} class={styles.around} />
                    </div>
                    <div ref={face} class={styles.face}>
                        <Show
                            when={learned()}
                            fallback={<Seating ref={(el) => (seating = el)} chunk={props.chunk} />}
                        >
                            <ChunkFace chunk={props.chunk} state="done" />
                        </Show>
                        <span ref={light} class={styles.light} />
                    </div>
                </div>
                <div class={styles.say}>
                    <h1 ref={title}>Chunk {count(props.chunk)} learned!</h1>
                    <div ref={words}>
                        <p>{props.text}</p>
                        <Facts outcome={props.outcome} isIn={ready()} />
                    </div>
                    <Gifts ref={(el) => (gifts = el)} medal="bronze" coins={0} chests={[chest.tier]} />
                </div>
            </div>
            <Actions
                {...props}
                actions={waits() && !asked() ? OPEN : props.actions}
                onDone={goOn}
                ready={ready()}
            />
        </main>
    );
}
