import type { PiDigits } from "@spidrun/core";
import { createSignal, For, type JSX, onCleanup, onMount } from "solid-js";

import { isCalm } from "../../lib/motion";
import { padLook } from "../../lib/settings";
import { Medal } from "../../ui/Medal";
import { CheckpointFace, ChunkFace } from "../learn/Node";
import { Hearts } from "../run/Hearts";
import styles from "./art.module.scss";

/** What an art waits before something in it changes, in ms. */
const LOOK = 700;

/** False at first and true once the picture was seen for a moment. */
function later(ms = LOOK): () => boolean {
    const [isOver, setOver] = createSignal(isCalm());

    onMount(() => {
        const timer = setTimeout(() => setOver(true), ms);
        onCleanup(() => clearTimeout(timer));
    });

    return isOver;
}

interface LineProps {
    /** Digits that are there already. */
    before?: string;
    /** Digits typed one after another. */
    typed?: string;
    /** A wrong one at the end. */
    wrong?: string;
    /** Digits to copy. */
    shown?: string;
    /** Places still empty. */
    slots?: number;
}

/** Digits the way they look while typing. */
export function Line(props: LineProps) {
    const typed = () => [...(props.typed ?? "")];

    return (
        <p class={styles.line}>
            <For each={[...(props.before ?? "")]}>{(digit) => <i data-look="before">{digit}</i>}</For>
            <For each={typed()}>
                {(digit, i) => (
                    <i data-look="typed" style={{ "--i": i() }}>
                        {digit}
                    </i>
                )}
            </For>
            {props.wrong && (
                <i data-look="wrong" style={{ "--i": typed().length }}>
                    {props.wrong}
                </i>
            )}
            <For each={[...(props.shown ?? "")]}>{(digit) => <i data-look="shown">{digit}</i>}</For>
            <For each={Array.from({ length: props.slots ?? 0 })}>{() => <i data-look="slot" />}</For>
        </p>
    );
}

const KEY = 44;
const STEP = 54;

/** The keypad with the way `digits` go over it. */
export function KeyPath(props: { digits: string }) {
    const rows = padLook().order === "phone" ? ["123", "456", "789"] : ["789", "456", "123"];
    const keys = rows.flatMap((row, y) =>
        [...row].map((digit, x) => ({ digit, x: x * STEP + KEY / 2, y: y * STEP + KEY / 2 })),
    );
    const way = [...props.digits].flatMap((digit) => keys.filter((key) => key.digit === digit));

    return (
        <svg
            class={styles.keys}
            aria-hidden="true"
            viewBox={`-3 -3 ${2 * STEP + KEY + 6} ${2 * STEP + KEY + 10}`}
        >
            <For each={keys}>
                {({ digit, x, y }) => (
                    <g data-on={props.digits.includes(digit) || undefined}>
                        <rect x={x - KEY / 2} y={y - KEY / 2 + 4} width={KEY} height={KEY} rx="11" />
                        <rect x={x - KEY / 2} y={y - KEY / 2} width={KEY} height={KEY} rx="11" />
                    </g>
                )}
            </For>
            <path d={`M${way.map(({ x, y }) => `${x} ${y}`).join("L")}`} pathLength="1" />
            <For each={keys}>
                {({ digit, x, y }) => (
                    <text x={x} y={y + 7}>
                        {digit}
                    </text>
                )}
            </For>
        </svg>
    );
}

/** A chunk whose ring fills up to three of its four sections, or that is learned. */
export function Node(props: { chunk: number; learned?: boolean }) {
    const isLater = later(400);
    const parts = () => [1, 1, 1, 0].map((done) => ({ digits: 25, done: isLater() ? done : 0 }));

    return (
        <span class={styles.node}>
            <ChunkFace
                chunk={props.chunk}
                state={props.learned ? "done" : "now"}
                parts={props.learned ? undefined : parts()}
            />
        </span>
    );
}

export function Gate(props: { index: number }) {
    return (
        <span class={styles.node}>
            <CheckpointFace index={props.index} state="now" />
        </span>
    );
}

/** Learned chunks out of order. */
export function Mixed(props: { chunks: readonly number[] }) {
    return (
        <div class={styles.mixed}>
            <For each={props.chunks}>
                {(chunk, i) => (
                    <span style={{ "--i": i() }}>
                        <ChunkFace chunk={chunk} state="done" />
                    </span>
                )}
            </For>
        </div>
    );
}

/** Lives, one of which goes. */
export function Lives() {
    const isLater = later();

    return (
        <div class={styles.lives}>
            <Hearts left={isLater() ? 2 : 3} />
        </div>
    );
}

/** The time left in No Mercy: it goes by itself, and comes back a little with every digit. */
export function Time() {
    return (
        <div class={styles.time}>
            <i />
        </div>
    );
}

export function Bronze() {
    return (
        <span class={styles.medal}>
            <Medal medal="bronze" />
        </span>
    );
}

/** A long part and three short ones, typed one after another. */
export function Parts() {
    return (
        <div class={styles.parts}>
            <For each={[10, 1.6, 1.6, 1.6]}>
                {(size, i) => (
                    <i style={{ "flex-grow": size, "--i": i() }}>
                        <u />
                    </i>
                )}
            </For>
        </div>
    );
}

/** Something in a circle, like Peek. */
export const Round = (props: { children: JSX.Element }) => <span class={styles.round}>{props.children}</span>;

export const digitsFrom = (pi: PiDigits, from: number, many: number): string =>
    pi.slice(from, from + many - 1);
