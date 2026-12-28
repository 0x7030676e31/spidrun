import { type MedalId, type Plans, planFor, type Span, sectionsOf, sizeOf, spanOf } from "@spidrun/core";
import { createUniqueId, Index, Show } from "solid-js";

import { isBright, metalStyle } from "../../lib/medalLook";
import { oneByOne } from "../../lib/oneByOne";
import type { StopState } from "./layout";
import styles from "./Node.module.scss";
import { Tag } from "./Tag";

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

/** Light falling across the face, in two bands. */
const Shine = () => (
    <svg class={styles.shine} viewBox="0 0 70 57" aria-hidden="true">
        <path d="M38.4 5.4C20.6 4.7 5.7 14.2 5.7 27.2c0 3.9.9 7.2 2.3 9.9q1.5 2.6 3.7.5L39.8 9q2.7-3.4-1.4-3.6zM49.4 10.9q2.5-2.4 5.1-.5 4 3 6.2 6.7 1.2 2.2-.8 4.2L32.8 48.9q-1.9 1.9-4.4 1.4-5.6-1-10.1-3.6-2.4-1.5-.4-3.6z" />
    </svg>
);

/** The player's own goal is in this chunk, and whether a run got there. */
export type GoalHere = "ahead" | "reached";

const POLE = "M4 4v20.500";
const CLOTH = "M2.200 2.300H18.400q2.300 0 1 2l-2.700 4.300 2.700 4.400q1.300 2-1 2H2.200Z";

/** A small flag in the color of the words next to it. */
export const Pennant = () => (
    <svg class={styles.pennant} viewBox="0 0 22 28" aria-hidden="true">
        <Outline />
    </svg>
);

/** The flag's shape, `wider` by that much all around. */
const Outline = (props: { wider?: number }) => (
    <>
        <path d={POLE} stroke-width={4 + 2 * (props.wider ?? 0)} />
        <path d={CLOTH} stroke-width={2 * (props.wider ?? 0)} />
    </>
);

/** The place of the goal's flag, cut into the stone. The flag itself fills it once the goal is reached. */
function FlagSlot(props: { filled: boolean }) {
    const mask = createUniqueId();

    return (
        <svg class={styles.slot} viewBox="0 0 22 28" aria-hidden="true">
            <mask id={mask} maskUnits="userSpaceOnUse" x="-5" y="-5" width="34" height="40">
                <g fill="#fff" stroke="#fff">
                    <Outline wider={1.1} />
                </g>
                <g fill="#000" stroke="#000" transform="translate(0 2.2)">
                    <Outline wider={1.1} />
                </g>
            </mask>
            <g class={styles.rim} transform="translate(0 0.9)">
                <Outline wider={1.1} />
            </g>
            <g class={styles.floor}>
                <Outline wider={1.1} />
            </g>
            <g class={styles.shade} mask={`url(#${mask})`}>
                <Outline wider={1.4} />
            </g>
            <Show when={props.filled}>
                <g data-flag>
                    <g class={styles.gap}>
                        <Outline wider={1.1} />
                    </g>
                    <g class={styles.side} transform="translate(0 0.9)">
                        <Outline />
                    </g>
                    <g class={styles.front} transform="translate(0 -0.7)">
                        <Outline />
                    </g>
                    <path class={styles.glint} d="M5.600 3.700H16.500" />
                </g>
            </Show>
        </svg>
    );
}

interface FaceProps {
    state: StopState;
    /** Around the chunk being learned. */
    parts?: readonly Part[];
    /** The ring breathes, for the one place on the path where the player is. */
    lively?: boolean;
}

/** A learned chunk has its medal as a rim, and the last medal all over. */
export function ChunkFace(
    props: FaceProps & {
        chunk: number;
        medal?: MedalId;
        /** Every section is done, and it waits for its perfect pass. */
        waits?: boolean;
        goal?: GoalHere;
    },
) {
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
            <Show when={!props.waits && props.parts}>
                {(parts) => <Ring parts={parts()} lively={props.lively} />}
            </Show>
            <span class={styles.disc}>
                <Show when={props.state === "done"}>
                    <Shine />
                </Show>
                <Show when={!props.goal}>
                    <b data-size={size()}>{props.chunk}</b>
                </Show>
            </span>
            <Show when={props.goal}>
                <FlagSlot filled={props.goal === "reached"} />
            </Show>
            <Show when={props.waits}>
                <Tag />
            </Show>
        </span>
    );
}

/** Something larger than a disc, for what comes after several of them. */
export function DiamondFace(props: FaceProps & { label: string }) {
    const clip = createUniqueId();

    return (
        <span class={styles.check} data-state={props.state}>
            <Show when={props.parts}>{(parts) => <Ring parts={parts()} lively={props.lively} />}</Show>
            <svg viewBox="-4 -4 86 80" aria-hidden="true">
                <clipPath id={clip}>
                    <path d={DIAMOND} />
                </clipPath>
                <path class={styles.edge} d={DIAMOND} transform="translate(0 4)" />
                <path class={styles.edge} d={DIAMOND} transform="translate(0 8)" />
                <g class={styles.face}>
                    <path d={DIAMOND} />
                    <Show when={props.state === "done"}>
                        <path
                            class={styles.glare}
                            clip-path={`url(#${clip})`}
                            d="M14 42C6 28 18 9 40 9q8 0 3 5L18 42q-2 3-4 0zM56 14q2-1 4 1l4 6q2 3-1 5L34 53q-3 3-7 2-8-2-4-6z"
                        />
                    </Show>
                </g>
            </svg>
            <b data-size={props.label.length > 4 ? "small" : props.label.length > 2 ? "middle" : undefined}>
                {props.label}
            </b>
        </span>
    );
}

/** Seen from a little above, like the button in it, so it is as far from it all around. */
const MIDDLE = [54, 51] as const;
const RADIUS = [46.5, 43.5] as const;
/** Half of what is between two arcs, with their round ends in it. */
const HALF_GAP = 0.16;

/** From one angle to another, clockwise from the top. */
function arcPath(from: number, to: number): string {
    const [a, b] = [from, to].map(
        (angle) =>
            `${(MIDDLE[0] + RADIUS[0] * Math.sin(angle)).toFixed(2)} ${(MIDDLE[1] - RADIUS[1] * Math.cos(angle)).toFixed(2)}`,
    );

    return `M${a}A${RADIUS.join(" ")} 0 ${to - from > Math.PI ? 1 : 0} 1 ${b}`;
}

/** How long the ring takes to fill by what is new, in ms. */
const RING = 900;

/** An arc for each section, as long as its digits. They fill like one bar that goes around. */
function Ring(props: { parts: readonly Part[]; lively?: boolean }) {
    const done = oneByOne(() => props.parts.map((part) => part.done), RING);
    const arcs = () => {
        const whole = props.parts.reduce((sum, { digits }) => sum + digits, 0);
        let at = 0;

        return props.parts.map(({ digits }) => {
            const from = at;
            at += (2 * Math.PI * digits) / whole;
            const long = at - from;
            const gap = props.parts.length > 1 ? Math.min(HALF_GAP / long, 0.3) : 0;

            // An arc can't end where it starts, so a section that is all of the ring stops just short of it.
            return { gap, path: arcPath(from, Math.min(at, from + 2 * Math.PI - 0.001)) };
        });
    };

    return (
        <svg
            class={styles.ring}
            viewBox="0 0 108 102"
            data-lively={props.lively || undefined}
            aria-hidden="true"
        >
            <Index each={arcs()}>
                {(arc) => <path d={arc().path} pathLength="1" style={{ "--arc-gap": arc().gap }} />}
            </Index>
            <Index each={arcs()}>
                {(arc, i) => (
                    <path
                        class={styles.arc}
                        d={arc().path}
                        pathLength="1"
                        style={{ "--arc-done": done()[i] ?? 0, "--arc-gap": arc().gap }}
                    />
                )}
            </Index>
        </svg>
    );
}
