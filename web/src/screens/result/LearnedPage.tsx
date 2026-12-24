import type { PiDigits } from "@spidrun/core";
import { createSignal, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { onPageKey } from "../../ui/onKey";
import { ChunkFace, type Part } from "../learn/Node";
import { Actions } from "./Actions";
import { type Aura, aura } from "./aura";
import type { ResultProps } from "./endings";
import { Facts } from "./Facts";
import { Gifts } from "./Gifts";
import styles from "./LearnedPage.module.scss";

const BRONZE = "#ee995c";
/** While the ring fills, in ms. Its gaps close at the end of it. */
const FILL = 1000;
/** Then it draws together into the rim. */
const CLOSE = 340;

interface LearnedPageProps extends ResultProps {
    chunk: number;
    text: string;
    /** The sections of the chunk. */
    parts: readonly Part[];
    pi: PiDigits;
}

/** A chunk is learned: the ring of its node closes and becomes a bronze rim, the way the path shows it from now on. */
export function LearnedPage(props: LearnedPageProps) {
    const show = startShow();
    const [filled, setFilled] = createSignal(show.isFast);
    const [learned, setLearned] = createSignal(show.isFast);
    let around!: HTMLDivElement;
    let face!: HTMLDivElement;
    let light!: HTMLSpanElement;
    let title!: HTMLHeadingElement;
    let gifts!: HTMLDivElement;
    let words!: HTMLDivElement;
    let back: Aura | undefined;

    const parts = () => props.parts.map(({ digits }) => ({ digits, done: filled() ? 1 : 0 }));

    const run = async (): Promise<void> => {
        await show.rest(320);
        back?.gather(FILL + CLOSE, BRONZE);
        setFilled(true);
        await show.rest(FILL);
        const ring = face.querySelector("svg");

        if (!show.isFast) {
            ring?.animate(
                { transform: ["none", "scale(0.7)"], opacity: [1, 0] },
                { duration: CLOSE, easing: "cubic-bezier(0.5, 0, 0.8, 0.5)", fill: "forwards" },
            );
        }

        await show.rest(CLOSE - 40);
        setLearned(true);

        if (show.isFast) {
            return;
        }

        light.animate(
            { opacity: [0.95, 0.5, 0], offset: [0, 0.25, 1] },
            { duration: 800, easing: "ease-out" },
        );
        face.animate(
            [
                { transform: "scale(0.94)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
                { transform: "scale(1.16)", offset: 0.36, easing: "ease-in-out" },
                { transform: "scale(0.98)", offset: 0.72, easing: "ease-in-out" },
                { transform: "none" },
            ],
            { duration: 900 },
        );
        back?.burst(BRONZE);
        feedback("level");
        comeIn(title, 160, "translateY(22px)", 480);
        comeIn(words, 280, "translateY(16px)", 420);
        comeIn(gifts, 420, "translateY(26px) scale(0.6)", 460);
    };

    onMount(() => {
        const first = (props.chunk - 1) * 100 + 1;
        back = aura(around, props.pi.slice(first, first + 99), face.clientWidth / 2, 3);
        comeIn(face, 0, "scale(0.7)", 420);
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

        if (!learned()) {
            event.preventDefault();
            show.hurry();
        } else if (event.key === "Escape") {
            event.preventDefault();
            props.onDone();
        }
    });

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main class={styles.page} data-learned={learned() || undefined} onClick={() => show.hurry()}>
            <div class={styles.wash} />
            <div class={styles.middle}>
                <div class={styles.stage}>
                    <div class={styles.sky} aria-hidden="true">
                        <div ref={around} class={styles.around} />
                    </div>
                    <div ref={face} class={styles.face}>
                        <ChunkFace
                            chunk={props.chunk}
                            state={learned() ? "done" : "now"}
                            parts={learned() ? undefined : parts()}
                        />
                        <span ref={light} class={styles.light} />
                    </div>
                </div>
                <div class={styles.say}>
                    <h1 ref={title}>Chunk {count(props.chunk)} learned!</h1>
                    <div ref={words}>
                        <p>{props.text}</p>
                        <Facts outcome={props.outcome} />
                    </div>
                    <Gifts ref={(el) => (gifts = el)} medal="bronze" coins={0} chests={[]} />
                </div>
            </div>
            <Actions {...props} ready={learned()} />
        </main>
    );
}
