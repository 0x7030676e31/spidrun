import type { DayKey, Stop } from "@spidrun/core";
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";

import { shortDate, yearOf } from "../../lib/calendar";
import { count } from "../../lib/format";
import { isCalm } from "../../lib/motion";
import { part, play, smooth } from "../../lib/timeline";
import { Flag } from "../../ui/Flag";
import { Rho } from "../../ui/Rho";
import type { RhoMood } from "../../ui/rhoArt";
import styles from "./Road.module.scss";
import { THINGS, type Thing } from "./things";
import { wayOf } from "./world";

const LARGE = 1.3;
/** Where in the view Rho is, unless the goal is near enough to see both. */
const EYE = 0.36;
/** Room for the flag and its number, and for Rho, in px. */
const [FLAG, RHO] = [34, 52];
/** The look back as its page opens: when it sets off and how long it takes, in ms, and from how many views back. */
const [WAIT, GLIDE, BACK] = [260, 1100, 1.6];

export interface RoadProps {
    stops: readonly Stop[];
    goal: number;
    /** Goals reached before this one. */
    reached: readonly number[];
    learned: number;
    today: DayKey;
    /** How far Rho is. It may change on every frame. */
    digits: number;
    mood: RhoMood;
    /** The goal that was just picked or reached: its flag goes into the ground. */
    planted?: number | null;
    /** On a page of its own, with the days, and one can look back along it. */
    large?: boolean;
    /** Opens a little way back and comes along the last days up to now. */
    looksBack?: boolean;
}

/** The player's own way through pi: every day they went further, Rho at their best, and a flag at the goal. */
export function Road(props: RoadProps) {
    let view!: HTMLDivElement;
    const way = createMemo(() =>
        wayOf({ stops: props.stops, goal: props.goal, reached: props.reached, learned: props.learned }),
    );
    const [end, setEnd] = createSignal(Number.POSITIVE_INFINITY);
    const zoom = () => (props.large ? LARGE : 1);
    const x = () => way().xOf(props.digits);
    const look = (): void => {
        setEnd((view.scrollLeft + view.clientWidth) / zoom());
    };

    /** Where the view has to be to see Rho, and the flag too if both fit. */
    const place = (): number => {
        const wide = view.clientWidth / zoom();
        const eye = x() - wide * EYE;
        const { goalX } = way();
        const withFlag = goalX === null ? eye : goalX + FLAG - wide;

        return Math.max(0, withFlag <= x() - RHO ? Math.max(eye, withFlag) : eye) * zoom();
    };

    const follow = (): void => {
        view.scrollLeft = place();
        look();
    };

    const dateOf = (day: DayKey): string =>
        day === props.today
            ? "Today"
            : `${shortDate(day)}${yearOf(day) === yearOf(props.today) ? "" : ` ’${day.slice(2, 4)}`}`;

    onMount(() => {
        const to = place();
        const from = Math.max(0, to - view.clientWidth * BACK);

        if (!props.looksBack || from === to) {
            follow();
            return;
        }

        const glide = play(
            WAIT + GLIDE,
            (ms) => {
                view.scrollLeft = from + (to - from) * smooth(part(ms, WAIT, GLIDE));
            },
            follow,
        );
        // Whoever takes hold of it goes where they want.
        view.addEventListener("pointerdown", glide.stop, { once: true });
        onCleanup(glide.stop);
    });
    createEffect(on(x, follow, { defer: true }));
    // Another goal: the road is a different one, and the view goes along it to where both can be seen.
    createEffect(
        on(way, () => view.scrollTo({ left: place(), behavior: isCalm() ? "auto" : "smooth" }), {
            defer: true,
        }),
    );

    return (
        <div class={styles.road} data-large={props.large || undefined} aria-hidden="true">
            <div ref={view} class={styles.view} onScroll={look}>
                <div
                    class={styles.world}
                    style={{
                        width: `max(100%, ${way().width}px)`,
                        "--x": `${x()}px`,
                        "--road": `${way().width}px`,
                        "--known": `${way().known?.x ?? 0}px`,
                        "--land": way().land,
                    }}
                >
                    <div class={styles.hills} />
                    <For each={way().plants}>
                        {(plant) => <Standing {...plant} isPassed={plant.x <= x()} />}
                    </For>
                    <For each={way().stops}>
                        {(stop) => (
                            <Standing
                                thing={stop.thing}
                                x={stop.x + 42}
                                size={66}
                                isPassed={stop.at <= props.digits}
                            />
                        )}
                    </For>
                    <div class={styles.ground} />
                    <Show when={way().known}>
                        <div class={styles.known} />
                    </Show>
                    <div class={styles.walked} />
                    <For each={way().stops}>
                        {({ at, day, x: atX }) => (
                            <p
                                class={styles.number}
                                data-passed={at <= props.digits || undefined}
                                style={{ left: `${atX}px` }}
                            >
                                <b>{count(at)}</b>
                                <Show when={props.large}>
                                    <span>{dateOf(day)}</span>
                                </Show>
                            </p>
                        )}
                    </For>
                    <Show when={props.large && way().known?.isSign && way().known}>
                        {(known) => (
                            <p class={styles.number} style={{ left: `${known().x}px` }}>
                                <b>{count(known().to)}</b>
                                <span>learned</span>
                            </p>
                        )}
                    </Show>
                    <For each={way().flags}>
                        {({ goal, x: atX }) => (
                            <span
                                class={styles.flag}
                                data-old={goal !== props.planted || undefined}
                                style={{ left: `${atX}px` }}
                            >
                                <Show when={props.large}>
                                    <b>{count(goal)}</b>
                                </Show>
                                <Show when={goal === props.planted} fallback={<Flag />}>
                                    <Flag planted />
                                </Show>
                            </span>
                        )}
                    </For>
                    <Show when={way().goalX}>
                        {(goalX) => (
                            <>
                                <span class={styles.flag} style={{ left: `${goalX() + 9}px` }}>
                                    <Show when={props.goal === props.planted} fallback={<Flag />}>
                                        <Flag planted />
                                    </Show>
                                </span>
                                <p class={styles.number} data-goal style={{ left: `${goalX()}px` }}>
                                    <b>{count(props.goal)}</b>
                                    <Show when={props.large}>
                                        <span>goal</span>
                                    </Show>
                                </p>
                            </>
                        )}
                    </Show>
                    <span class={styles.rho} data-walking={props.mood === "running" || undefined}>
                        <Rho mood={props.mood} />
                    </span>
                </div>
            </div>
            <Show when={(way().goalX ?? 0) + FLAG / 2 > end()}>
                <span class={styles.ahead}>
                    <Flag />
                    <b>{count(props.goal)}</b>
                </span>
            </Show>
        </div>
    );
}

function Standing(props: { thing: Thing; x: number; size: number; isPassed: boolean }) {
    return (
        <svg
            class={styles.thing}
            data-passed={props.isPassed || undefined}
            style={{ left: `${props.x}px`, width: `${props.size}px` }}
            viewBox="0 0 100 100"
            innerHTML={THINGS[props.thing]}
        />
    );
}
