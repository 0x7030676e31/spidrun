import type { PiDigits } from "@spidrun/core";
import { For, onCleanup, onMount } from "solid-js";
import { Portal } from "solid-js/web";

import { isCalm } from "../../lib/motion";
import { PARTY_INKS } from "../../lib/piDay";
import { between } from "../../lib/random";
import { Rho } from "../../ui/Rho";
import { PARTY_HAT } from "../../ui/wearArt";
import styles from "./PiDay.module.scss";

/** The innermost circle, how far the next one is and how far apart digits stand on it, in px. */
const RINGS = { first: 94, apart: 22, digits: 17 } as const;
const EDGE = 12;
const FALLING = 46;

/** It rains once each time the app is opened. */
let hasRained = false;

/** Rho in a party hat under a rainbow of pi, in place of the usual greeting. Only looks: the day pays nothing. */
export function PiDay(props: { title: string; text: string; pi: PiDigits }) {
    let arcs!: HTMLDivElement;

    onMount(() => {
        for (const [i, ink] of [...PARTY_INKS].reverse().entries()) {
            const ring = drawRing(
                props.pi.slice(1 + 40 * i, 200 + 40 * i),
                RINGS.first + RINGS.apart * i,
                ink,
            );
            arcs.append(ring);

            if (!isCalm()) {
                ring.animate(
                    [
                        { opacity: 0, scale: 0.7 },
                        { opacity: 1, scale: 1.03, offset: 0.7 },
                        { opacity: 1, scale: 1 },
                    ],
                    { duration: 520, delay: 60 + 70 * i, fill: "backwards", easing: "ease-out" },
                );
                ring.animate(
                    { rotate: ["0deg", `${i % 2 === 0 ? 360 : -360}deg`] },
                    { duration: 120_000, iterations: Infinity },
                );
            }
        }
    });

    return (
        <section class={styles.party}>
            <div ref={arcs} class={styles.arcs} aria-hidden="true" />
            <Rho mood="cheer" costume={PARTY_HAT} />
            <h1>{props.title}</h1>
            <p>{props.text}</p>
            <Rain pi={props.pi} />
        </section>
    );
}

/** A circle of digits. The lower half stays behind the words. */
function drawRing(digits: string, radius: number, ink: string): HTMLCanvasElement {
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
        g.font = "700 16px 'JetBrains Mono', monospace";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = ink;

        for (let i = 0; i < many; i++) {
            g.save();
            g.rotate((2 * Math.PI * i) / many);
            g.fillText(digits.charAt(i % digits.length), 0, -radius);
            g.restore();
        }
    }

    return canvas;
}

/** Digits fall over the screen, in order from the left and each at its own pace. */
function Rain(props: { pi: PiDigits }) {
    if (hasRained || isCalm()) {
        return null;
    }

    hasRained = true;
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
                    delay: between(260, 1160),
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
