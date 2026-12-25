import type { Overview } from "@spidrun/core";
import { createSignal, onCleanup, onMount } from "solid-js";

import { count } from "../../lib/format";
import { heatOf } from "../../lib/heat";
import { comeIn } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { Button } from "../../ui/Button";
import { onPageKey } from "../../ui/onKey";
import { flame, GONE } from "./flame";
import hearth from "./Hearth.module.scss";
import styles from "./LostPage.module.scss";

/** It still burns for so long, and by then it is out and the words come, in ms. */
const BURNS = 1050;
const OUT = 1800;

interface LostPageProps {
    ended: NonNullable<Overview["ended"]>;
    longest: number;
    onRun: () => void;
    onClose: () => void;
}

/** Once, on the first visit after a streak ended: its flame goes out. */
export function LostPage(props: LostPageProps) {
    const { days } = props.ended;
    const heat = heatOf(days);
    const show = startShow();
    const [isOut, setOut] = createSignal(show.isFast);
    let canvas!: HTMLCanvasElement;
    let glow!: HTMLElement;
    let page!: HTMLElement;
    let words!: HTMLParagraphElement;
    let foot!: HTMLDivElement;

    const say = async (): Promise<void> => {
        await show.rest(BURNS + OUT);
        setOut(true);

        if (!show.isFast) {
            comeIn(words, 0, "translateY(12px)", 480);
            comeIn(foot, 160, "translateY(12px)", 420);
        }

        foot.querySelector("button")?.focus({ preventScroll: true });
    };

    onMount(async () => {
        const { burn, die, power } = flame(canvas, heat, days);
        const shine = (light: number): void => {
            glow.style.opacity = String((0.55 + 0.25 * power) * light);
            page.style.setProperty("--light", String(light));
        };

        onCleanup(() => show.stop());
        shine(1);
        comeIn(canvas, 0, "scale(0.94)", 360);
        void say();
        await show.move(BURNS, (k) => burn((k * BURNS) / 1000));
        await show.move(1000 * GONE, (k) => shine(die(BURNS / 1000 + k * GONE, k * GONE)));
    });

    onPageKey((event) => {
        if (["Enter", " ", "Escape"].includes(event.key) && !isOut()) {
            event.preventDefault();
            show.hurry();
        } else if (event.key === "Escape") {
            event.preventDefault();
            props.onClose();
        }
    });

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main
            ref={page}
            class={styles.page}
            data-out={isOut() || undefined}
            style={{ "--glow": heat.glow, "--hot": heat.ink }}
            onClick={() => show.hurry()}
        >
            <div class={styles.middle}>
                <div class={`${hearth.hearth} ${styles.flame}`} aria-hidden="true">
                    <i ref={glow} />
                    <canvas ref={canvas} />
                </div>
                <h1>{count(days)} days</h1>
                <p ref={words}>
                    Your streak has ended.{" "}
                    {days === props.longest
                        ? "It's still your longest."
                        : `Your longest is still ${count(props.longest)} days.`}
                </p>
            </div>
            <div ref={foot} class={styles.foot} inert={!isOut()}>
                <Button kind="main" onClick={() => props.onRun()}>
                    Light a new one
                </Button>
                <Button kind="quiet" onClick={() => props.onClose()}>
                    Not now
                </Button>
            </div>
        </main>
    );
}
