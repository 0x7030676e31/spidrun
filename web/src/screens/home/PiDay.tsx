import { type DayKey, PIE, type PiDigits, slicesEaten } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";

import { feedback } from "../../lib/feedback";
import { comeIn, isCalm } from "../../lib/motion";
import { PARTY_INKS } from "../../lib/piDay";
import { between } from "../../lib/random";
import { rememberAs } from "../../lib/remember";
import { startShow } from "../../lib/show";
import { whenChanged } from "../../lib/whenChanged";
import { Bunting } from "../../ui/Bunting";
import { PIE_BOX, SLICES, TIN_ART } from "../../ui/pieArt";
import { Rho } from "../../ui/Rho";
import styles from "./PiDay.module.scss";

/** The innermost circle, how far the next one is and how far apart digits stand on it, in px. */
const RINGS = { first: 74, apart: 25, digits: 18, many: 8 } as const;
const EDGE = 12;
const FALLING = 46;
/** The first slice waits until the page is there. After that they follow each other, in ms. */
const APPETITE = 620;
const BITE = 460;
const NEXT_BITE = 310;
/** How high Rho's mouth is, measured in the pie's drawing. */
const MOUTH = -60;

/** The slices that were seen being eaten, so that each goes only once. */
const [seen, setSeen] = rememberAs<{ day: DayKey; slices: number }>("pie", { day: "", slices: 0 }, (kept) =>
    typeof kept === "object" &&
    kept !== null &&
    "day" in kept &&
    "slices" in kept &&
    typeof kept.day === "string" &&
    typeof kept.slices === "number"
        ? { day: kept.day, slices: kept.slices }
        : null,
);

function wordsOf(digits: number, isDone: boolean, isFresh: boolean): string {
    if (isDone) {
        return `${PIE.digits} digits typed, and nothing left but crumbs.`;
    }

    if (digits > 0) {
        return `${Math.min(digits, PIE.digits)} of ${PIE.digits} digits typed. Rho is still hungry.`;
    }

    return `${isFresh ? "A good day to start. " : ""}Type ${PIE.digits} digits today to help Rho finish his pie.`;
}

/** Rho and his pie, in place of the usual greeting on 14 March. What is typed that day finishes it, slice by slice. */
export function PiDay(props: { day: DayKey; digits: number; isFresh: boolean; pi: PiDigits }) {
    const eaten = () => slicesEaten(props.digits);
    const before = seen().day === props.day ? Math.min(seen().slices, eaten()) : 0;
    const [gone, setGone] = createSignal(before);
    const [isEating, setEating] = createSignal(false);
    const [isRaining, setRaining] = createSignal(false);
    const show = startShow();
    const isDone = () => gone() >= PIE.slices;
    let scene!: HTMLDivElement;
    let rings!: HTMLDivElement;
    let words!: HTMLDivElement;

    const eat = async (): Promise<void> => {
        if (isEating() || gone() >= eaten()) {
            return;
        }

        setEating(true);

        while (gone() < eaten()) {
            const slice = gone();
            const rho = scene.querySelector("[data-mood]");

            if (!isCalm()) {
                feedback("coin");
                bite(scene.querySelector<SVGGElement>(`[data-slice="${slice}"]`), rho);
                await show.rest(NEXT_BITE);
            }

            setGone(slice + 1);
            setSeen({ day: props.day, slices: slice + 1 });
        }

        await show.rest(BITE);
        setEating(false);

        if (isDone()) {
            feedback("level");
            setRaining(!isCalm());
        }
    };

    onMount(() => {
        for (let i = 0; i < RINGS.many; i++) {
            const ring = drawRing(
                props.pi.slice(1 + 60 * i, 1 + 60 * (i + 2)),
                RINGS.first + RINGS.apart * i,
            );
            rings.append(ring);

            if (!isCalm()) {
                ring.animate(
                    { rotate: ["0deg", `${i % 2 === 0 ? 360 : -360}deg`] },
                    { duration: 240_000, iterations: Infinity },
                );
            }
        }

        comeIn(scene, 60, "translateY(26px) scale(0.94)", 460);
        comeIn(words, 160);
        void show.rest(APPETITE).then(eat);
    });
    whenChanged(eaten, () => void eat());
    onCleanup(() => show.stop());

    return (
        <section class={styles.party}>
            <Bunting class={styles.bunting} />
            <div ref={scene} class={styles.scene} aria-hidden="true">
                <div ref={rings} class={styles.rings} />
                <Rho mood={isEating() ? "proud" : isDone() ? "cheer" : "happy"} />
                <svg viewBox={PIE_BOX} aria-hidden="true">
                    <g innerHTML={TIN_ART} />
                    <For each={SLICES}>
                        {({ slice, art }) => (
                            <Show when={slice >= before}>
                                <g
                                    data-slice={slice}
                                    data-gone={slice < gone() || undefined}
                                    innerHTML={art}
                                />
                            </Show>
                        )}
                    </For>
                </svg>
            </div>
            <div ref={words}>
                <h1>Happy Pi Day!</h1>
                <p>{wordsOf(props.digits, isDone(), props.isFresh)}</p>
            </div>
            <Show when={isRaining()}>
                <Rain pi={props.pi} />
            </Show>
        </section>
    );
}

/** A slice goes up to Rho's mouth and gets smaller on the way, and he takes it with a gulp. */
function bite(slice: SVGGElement | null, rho: Element | null): void {
    if (!slice) {
        return;
    }

    const { x, y, width, height } = slice.getBBox();
    const to = (k: number, size: number): string =>
        `translate(${-k * (x + width / 2)}px, ${k * (MOUTH - y - height / 2)}px) scale(${size})`;

    // Or it would pass behind the slices that lie further back.
    slice.parentElement?.append(slice);
    slice.animate(
        [
            { transform: to(0, 1), opacity: 1, easing: "cubic-bezier(0.4, 0, 0.5, 1)" },
            { transform: to(0.72, 0.72), opacity: 1, offset: 0.6, easing: "ease-in" },
            { transform: to(1, 0.16), opacity: 1, offset: 0.97 },
            { transform: to(1, 0.1), opacity: 0 },
        ],
        { duration: BITE, fill: "forwards" },
    );
    rho?.animate(
        [
            { transform: "none" },
            { transform: "scale(0.97, 1.04)", offset: 0.4 },
            { transform: "scale(1.06, 0.94)", offset: 0.7 },
            { transform: "none" },
        ],
        { duration: 300, delay: BITE * 0.65, easing: "ease-out" },
    );
}

/** A circle of pi behind Rho, from him to every edge. */
function drawRing(digits: string, radius: number): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d");
    const half = radius + EDGE;
    const sharp = Math.min(2, devicePixelRatio || 1);
    canvas.width = canvas.height = 2 * half * sharp;
    canvas.style.width = `${2 * half}px`;
    canvas.style.margin = `${-half}px`;

    if (g) {
        const many = Math.floor((2 * Math.PI * radius) / RINGS.digits);
        g.scale(sharp, sharp);
        g.translate(half, half);
        g.font = "700 15px 'JetBrains Mono', monospace";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "#fff";

        for (let i = 0; i < many; i++) {
            g.save();
            g.rotate((2 * Math.PI * i) / many);
            g.fillText(digits.charAt(i % digits.length), 0, -radius);
            g.restore();
        }
    }

    return canvas;
}

/** Digits fall over the screen once the pie is gone, in order from the left and each at its own pace. */
function Rain(props: { pi: PiDigits }) {
    let sky!: HTMLDivElement;
    const digits = [...`3${props.pi.slice(1, Math.min(FALLING, Math.round(innerWidth / 10)) - 1)}`];

    onMount(() => {
        const falls = [...sky.children].map((digit) =>
            digit.animate(
                [
                    { transform: "translate(0, -50px)", opacity: 1 },
                    { opacity: 1, offset: 0.8 },
                    {
                        transform: `translate(${between(-50, 50)}px, ${innerHeight * between(0.75, 1.05)}px) rotate(${between(-160, 160)}deg)`,
                        opacity: 0,
                    },
                ],
                {
                    duration: between(1900, 3100),
                    delay: between(0, 900),
                    easing: "cubic-bezier(0.35, 0.1, 0.7, 0.9)",
                    fill: "both",
                },
            ),
        );
        onCleanup(() => {
            for (const fall of falls) {
                fall.cancel();
            }
        });
    });

    return (
        <Portal>
            <div ref={sky} class={styles.rain} aria-hidden="true">
                <For each={digits}>
                    {(digit, i) => (
                        <i
                            style={{
                                left: `${(100 * (i() + between(0.1, 0.9))) / digits.length}%`,
                                color: PARTY_INKS[i() % PARTY_INKS.length],
                                "font-size": `${between(18, 34)}px`,
                            }}
                        >
                            {digit}
                        </i>
                    )}
                </For>
            </div>
        </Portal>
    );
}
