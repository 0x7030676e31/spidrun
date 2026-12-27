import type { PiDigits } from "@spidrun/core";
import {
    type Accessor,
    batch,
    createContext,
    createEffect,
    createSignal,
    For,
    type JSX,
    onCleanup,
    Show,
    untrack,
    useContext,
} from "solid-js";

import { ORDERS, PAD, type Pad } from "../../lib/keypadPath";
import { isCalm, wait } from "../../lib/motion";
import { padLook } from "../../lib/settings";
import { Bar } from "../../ui/Bar";
import { Medal } from "../../ui/Medal";
import { Wearing } from "../../ui/Rho";
import { keyColors, oneKey } from "../../ui/shop/keyLooks";
import { ChunkFace, DiamondFace } from "../learn/Node";
import { Guide } from "../run/Guide";
import { Hearts } from "../run/Hearts";
import styles from "./art.module.scss";

/** The slide has been in view. Until then a picture is seen the way it begins, also from the slide before it. */
export const Playing = createContext<Accessor<boolean>>(() => true);

/** What an art waits before something in it changes, in ms. */
const LOOK = 700;

/** Runs `start` once the picture is in view. */
function whenPlaying(start: () => void): void {
    const isPlaying = useContext(Playing);

    createEffect(() => {
        if (isPlaying()) {
            start();
        }
    });
}

/** False at first and true once the picture was seen for a moment. */
function later(ms = LOOK): () => boolean {
    const [isOver, setOver] = createSignal(isCalm());

    whenPlaying(() => {
        const timer = setTimeout(() => setOver(true), ms);
        onCleanup(() => clearTimeout(timer));
    });

    return isOver;
}

/** From one typed digit to the next, and how long all places are seen empty before the first, in ms. */
const KEY_EVERY = 190;
const FIRST_KEY = 480;

/** How many of `many` digits have been typed by now, one after another. */
function typing(many: number): () => number {
    const [typed, setTyped] = createSignal(isCalm() ? many : 0);

    whenPlaying(() => {
        if (untrack(typed) === many) {
            return;
        }

        let timer = setTimeout(function type() {
            if (setTyped((now) => now + 1) < many) {
                timer = setTimeout(type, KEY_EVERY);
            }
        }, FIRST_KEY);
        onCleanup(() => clearTimeout(timer));
    });

    return typed;
}

interface LineProps {
    /** Digits that are there already. */
    before?: string;
    /** Digits typed one after another. */
    typed?: string;
    /** A wrong one at the end. */
    wrong?: string;
    /** Places still empty after that. */
    slots?: number;
    /** Shows the digits to type before they are typed, for copying them. */
    copied?: boolean;
    /** How many are typed. Left out, they come by themselves. */
    at?: number;
}

/** Digits the way they look while typing: all places are there, and the digits take them one by one. */
export function Line(props: LineProps) {
    const before = [...(props.before ?? "")];
    const typed = [...(props.typed ?? ""), ...(props.wrong ?? "")];
    const places = [...typed, ...Array.from({ length: props.slots ?? 0 }, () => null)];
    const isWrong = (i: number): boolean => props.wrong !== undefined && i === typed.length - 1;
    const byItself = props.at === undefined ? typing(typed.length) : null;
    const at = () => byItself?.() ?? props.at ?? 0;

    return (
        <p class={styles.line}>
            <For each={before}>
                {(digit) => (
                    <i>
                        <b data-look="before">{digit}</b>
                    </i>
                )}
            </For>
            <For each={places}>
                {(digit, i) => (
                    <i data-next={(i() === at() && !isWrong(i() - 1)) || undefined}>
                        <Show when={digit !== null && (props.copied || i() < at())} fallback={<u />}>
                            <b
                                data-look={
                                    i() >= at()
                                        ? "shown"
                                        : isWrong(i())
                                          ? "wrong"
                                          : props.copied
                                            ? "copied"
                                            : "typed"
                                }
                            >
                                {digit}
                            </b>
                        </Show>
                    </i>
                )}
            </For>
        </p>
    );
}

/** The whole way is seen this long before the keys are pressed, then a key every so often, then it starts over. In ms. */
const WHOLE_FOR = 2600;
const PRESS_EVERY = 520;
const DONE_FOR = 1500;
const HELD_FOR = 130;

/** A group being copied: the way over the keys, drawn as in a lesson, and the digits as they are typed. */
export function Copying(props: { digits: string }) {
    const [at, setAt] = createSignal(0);
    const [isWhole, setWhole] = createSignal(true);
    const [held, setHeld] = createSignal<string | null>(null);

    whenPlaying(() => {
        let isOver = false;

        const show = async (): Promise<void> => {
            while (!isOver) {
                await wait(WHOLE_FOR);
                setWhole(false);
                await wait(PRESS_EVERY);

                for (const [i, digit] of [...props.digits].entries()) {
                    batch(() => {
                        setAt(i + 1);
                        setHeld(digit);
                    });
                    await wait(HELD_FOR);
                    setHeld(null);
                    await wait(PRESS_EVERY - HELD_FOR);
                }

                await wait(DONE_FOR);
                batch(() => {
                    setAt(0);
                    setWhole(true);
                });
            }
        };

        // With less motion there is no waiting either, and the whole way says it all.
        if (!isCalm()) {
            void show();
        }

        onCleanup(() => {
            isOver = true;
        });
    });

    return (
        <>
            <Line typed={props.digits} copied at={at()} />
            <Keys digits={props.digits} at={at()} whole={isWhole()} held={held()} />
        </>
    );
}

/** The three upper rows of the player's keypad. */
function Keys(props: { digits: string; at: number; whole: boolean; held: string | null }) {
    const wearing = useContext(Wearing);
    const pad: Pad = {
        width: PAD.width,
        height: PAD.height,
        pitch: PAD.pitch,
        order: ORDERS[padLook().order],
        zero: "middle",
    };
    const isOnWay = (digit: string) =>
        props.whole ? props.digits.includes(digit) : props.digits.charAt(props.at) === digit;

    return (
        <div class={styles.keys} style={keyColors(wearing().keys)} data-shape={wearing().shape ?? undefined}>
            <For each={[...pad.order]}>
                {(digit, i) => (
                    <i
                        style={oneKey(wearing().keys, i())}
                        data-way={isOnWay(digit) || undefined}
                        data-whole={props.whole || undefined}
                        data-held={props.held === digit || undefined}
                    />
                )}
            </For>
            <div>
                <Guide
                    digits={props.digits}
                    at={props.at}
                    whole={props.whole}
                    walking={false}
                    pad={pad}
                    going={false}
                />
            </div>
        </div>
    );
}

/** A chunk with one of its four sections done, whose ring fills up to three of them, or one that is learned. */
export function Node(props: { chunk: number; learned?: boolean }) {
    const isLater = later(400);
    const parts = () => (isLater() ? [1, 1, 1, 0] : [1, 0, 0, 0]).map((done) => ({ digits: 25, done }));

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
            <DiamondFace label={`${props.index + 1}K`} state="now" />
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
    return <Bar class={styles.time} share={1} pace="frame" color="#ff9a2e" />;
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
                        <Bar share={1} pace="frame" />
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
