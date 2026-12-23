import { type MedalId, type Plans, planFor, type Span, sectionsOf, sizeOf, spanOf } from "@spidrun/core";
import { createUniqueId, Index, Show } from "solid-js";

import { count } from "../../lib/format";
import { isBright, metalStyle } from "../../lib/medalLook";
import type { StopState } from "./layout";
import styles from "./Node.module.scss";

const DIAMOND =
    "M23.7 6.9Q39 -6 54.3 6.9L68.7 19.1Q84 32 68.7 44.9L54.3 57.1Q39 70 23.7 57.1L9.3 44.9Q-6 32 9.3 19.1Z";

/** A section of the chunk being learned: its digits and how much of it is done, from 0 to 1. */
export interface Part {
    digits: number;
    done: number;
}

/** The sections of a chunk, with `done` saying how much of each is. */
export function partsOf(plans: Plans, chunk: number, done: (groups: readonly Span[]) => number): Part[] {
    return sectionsOf(planFor(plans, chunk), chunk).map((groups) => ({
        digits: sizeOf(spanOf(groups)),
        done: done(groups),
    }));
}

const Shine = () => (
    <svg class={styles.shine} viewBox="0 0 70 57" aria-hidden="true">
        <path d="M10 38C2 24 14 5 36 5q8 0 3 5L14 38q-2 3-4 0zM52 10q2-1 4 1l4 6q2 3-1 5L30 49q-3 3-7 2-8-2-4-6z" />
    </svg>
);

interface FaceProps {
    state: StopState;
    /** Around the chunk being learned. */
    parts?: readonly Part[];
}

/** A learned chunk has its medal as a rim, and the last medal all over. */
export function ChunkFace(props: FaceProps & { chunk: number; medal?: MedalId }) {
    const size = () => (props.chunk > 999 ? "small" : props.chunk > 99 ? "middle" : undefined);
    const medal = () => (props.state === "done" ? (props.medal ?? "bronze") : undefined);

    return (
        <span
            class={styles.chunk}
            data-state={props.state}
            data-medal={medal()}
            data-bright={isBright(medal() ?? "bronze") || undefined}
            style={medal() && metalStyle(medal() ?? "bronze")}
        >
            <Show when={props.parts}>{(parts) => <Ring parts={parts()} />}</Show>
            <span class={styles.disc}>
                <Show when={props.state !== "locked"}>
                    <Shine />
                </Show>
                <b data-size={size()}>{props.chunk}</b>
            </span>
        </span>
    );
}

export function CheckpointFace(props: FaceProps & { index: number }) {
    const clip = createUniqueId();

    return (
        <span class={styles.check} data-state={props.state}>
            <svg viewBox="-4 -4 86 80" aria-hidden="true">
                <clipPath id={clip}>
                    <path d={DIAMOND} />
                </clipPath>
                <path class={styles.edge} d={DIAMOND} transform="translate(0 4)" />
                <path class={styles.edge} d={DIAMOND} transform="translate(0 8)" />
                <g class={styles.face}>
                    <path d={DIAMOND} />
                    <Show when={props.state !== "locked"}>
                        <path
                            class={styles.glare}
                            clip-path={`url(#${clip})`}
                            d="M14 42C6 28 18 9 40 9q8 0 3 5L18 42q-2 3-4 0zM56 14q2-1 4 1l4 6q2 3-1 5L34 53q-3 3-7 2-8-2-4-6z"
                        />
                    </Show>
                </g>
            </svg>
            <b data-size={props.index > 8 ? "middle" : undefined}>{count(props.index + 1)}K</b>
        </span>
    );
}

/** The ring is a plain circle round the middle of the button, in px. */
const RADIUS = 43.5;
const MIDDLE = { x: 35, y: 32.5 };
/** Half of what is between two arcs, with their round ends in it. */
const HALF_GAP = 0.16;

/** From one angle to another, clockwise from the top. */
function arcPath(from: number, to: number): string {
    const [a, b] = [from, to].map(
        (angle) =>
            `${(MIDDLE.x + RADIUS * Math.sin(angle)).toFixed(2)} ${(MIDDLE.y - RADIUS * Math.cos(angle)).toFixed(2)}`,
    );

    return `M${a}A${RADIUS} ${RADIUS} 0 ${to - from > Math.PI ? 1 : 0} 1 ${b}`;
}

/** An arc for each section, as long as its digits. Once all are done the gaps close. */
function Ring(props: { parts: readonly Part[] }) {
    const arcs = () => {
        const whole = props.parts.reduce((sum, { digits }) => sum + digits, 0);
        let at = 0;

        return props.parts.map(({ digits, done }) => {
            const from = at;
            at += (2 * Math.PI * digits) / whole;
            const gap = props.parts.length > 1 ? Math.min(HALF_GAP, 0.3 * (at - from)) : 0.001;

            return { done, path: arcPath(from + gap, at - gap), join: arcPath(at - gap, at + gap) };
        });
    };
    const isWhole = () => props.parts.every(({ done }) => done === 1);

    return (
        <svg
            class={styles.ring}
            viewBox="-14 -16.5 98 98"
            data-whole={isWhole() || undefined}
            aria-hidden="true"
        >
            <Index each={arcs()}>{(arc) => <path d={arc().path} />}</Index>
            <Index each={arcs()}>
                {(arc) => (
                    <path class={styles.arc} d={arc().path} pathLength="1" style={{ "--done": arc().done }} />
                )}
            </Index>
            <Index each={arcs()}>{(arc) => <path class={styles.join} d={arc().join} pathLength="1" />}</Index>
        </svg>
    );
}
