import type { DayKey } from "@spidrun/core";
import { createEffect, createMemo, createSignal, Index, on, onCleanup, onMount, Show } from "solid-js";

import { shortDate, yearOf } from "../../lib/calendar";
import { count } from "../../lib/format";
import { comeIn, wait } from "../../lib/motion";
import { play, smooth } from "../../lib/timeline";
import { whenChanged } from "../../lib/whenChanged";
import { Flag } from "../../ui/Flag";
import { TickIcon } from "../../ui/icons";
import { JumpButton } from "../../ui/JumpButton";
import { Rho } from "../../ui/Rho";
import type { RhoMood } from "../../ui/rhoArt";
import { sparks } from "../../ui/sparks";
import { appear, cheer } from "../learn/moves";
import { type Climb, type Station, WIDTH } from "./climb";
import styles from "./Road.module.scss";
import { THINGS } from "./things";

/** How far down the window Rho is, and how much of the road there is above a goal that can be seen with him, in px. */
const [EYE, ABOVE] = [0.6, 96];
/** One stop comes in after the other, in ms. */
const APART = 45;
/** How long the view takes to the goal or back, in ms: a little more for each px, but nobody waits for long. */
const glideTime = (px: number): number => Math.min(1300, 420 + Math.abs(px) * 0.5);
/** The flag stands for this long before the view goes back to Rho, in ms. */
const LOOK = 750;

interface RoadProps {
    climb: Climb;
    /** How far up Rho is, see `posOf`. It may change on every frame, and the view goes with him. */
    pos: number;
    /** The number over him. */
    digits: number;
    learned: number;
    today: DayKey;
    mood: RhoMood;
    /** The goal was reached just now: its flag goes into the ground again. */
    isWon?: boolean;
    /** One can look around, and has a way back. */
    isOpen?: boolean;
}

/** The player's own way up to their goal: a stop at every round number, Rho at their best run, and the flag at the end. */
export function Road(props: RoadProps) {
    let view!: HTMLDivElement;
    let list!: HTMLOListElement;
    let lines!: SVGSVGElement;
    let glide = { stop: (): void => {} };
    /** Each time the view goes somewhere by itself. A newer one ends those before it. */
    let trip = 0;
    const [top, setTop] = createSignal(0);
    const [height, setHeight] = createSignal(0);
    /** The flag of a goal that was just picked isn't there before the view is. */
    const [isBare, setBare] = createSignal(false);
    const [planted, setPlanted] = createSignal(0);
    const place = createMemo(() => props.climb.placeOf(props.pos));
    const goal = () => props.climb.stations[props.climb.goalAt];
    const goalY = () => goal()?.y ?? 0;
    const knownTo = () =>
        props.learned >= (goal()?.at ?? 0)
            ? props.climb.goalAt
            : Math.min(props.climb.goalAt, props.climb.posOf(props.learned));

    /** Where the view has to be to see Rho, and the goal too if both fit. */
    const eyeOnRho = (): number => {
        const { y } = place();
        const least = y - view.clientHeight * EYE;
        const both = goalY() - ABOVE;

        return Math.max(0, both < least && y + 40 - both < view.clientHeight ? both : least);
    };
    const eyeOnGoal = (): number => Math.max(0, goalY() - view.clientHeight * 0.36);

    const away = (): "up" | "down" | null => {
        const y = place().y - top();

        return !props.isOpen || height() === 0 ? null : y < 30 ? "up" : y > height() + 10 ? "down" : null;
    };

    const look = (to: number): void => {
        view.scrollTop = to;
        setTop(view.scrollTop);
    };

    const glideTo = (to: number): Promise<void> =>
        new Promise((done) => {
            const from = view.scrollTop;
            const ms = glideTime(to - from);
            glide.stop();
            glide = play(ms, (now) => look(from + (to - from) * smooth(now / ms)), done);
        });

    /** Whoever takes hold of the road, or asks for another place on it, looks where they want. */
    const takeOver = (): void => {
        trip++;
        glide.stop();
        setBare(false);
    };

    const go = (to: number): void => {
        takeOver();
        void glideTo(to);
    };

    /** Up to the goal that was just picked, its flag goes into the ground, and back. */
    const plant = async (): Promise<void> => {
        const mine = ++trip;
        setBare(true);
        await glideTo(eyeOnGoal());

        if (mine !== trip) {
            return;
        }

        setPlanted((times) => times + 1);
        setBare(false);
        await wait(LOOK);

        if (mine === trip) {
            await glideTo(eyeOnRho());
        }
    };

    onMount(() => {
        const watcher = new ResizeObserver(() => setHeight(view.clientHeight));
        watcher.observe(view);
        onCleanup(() => {
            watcher.disconnect();
            takeOver();
        });
        look(eyeOnRho());

        // From the lowest one that can be seen up.
        const { top: from, bottom: to } = view.getBoundingClientRect();
        const seen = [...list.children]
            .filter((stop) => {
                const { y } = stop.getBoundingClientRect();

                return y > from - 60 && y < to + 60;
            })
            .sort((a, b) => b.getBoundingClientRect().y - a.getBoundingClientRect().y);

        comeIn(lines, 0, "none", 320);

        for (const [i, stop] of seen.entries()) {
            const at = 60 + APART * i;
            const [thing, stone, words] = stop.children;

            if (thing && stone instanceof HTMLElement && words) {
                appear(stone, at);
                comeIn(words, at + 70, "translateY(8px)", 260);
                comeIn(thing, at + 110, "translateY(14px) scale(0.7)", 320);
            }
        }
    });

    // One effect for both, since another goal moves everything and Rho with it.
    createEffect(
        on(
            [() => props.climb, place],
            ([climb, now], before) => {
                const [was, stood] = before ?? [climb, now];

                if (was.stations[was.goalAt]?.at === climb.stations[climb.goalAt]?.at) {
                    look(eyeOnRho());
                    return;
                }

                // The road grew at its top, and what is seen stays where it is.
                look(top() + now.y - stood.y);
                void plant();
            },
            { defer: true },
        ),
    );
    whenChanged(
        () => props.isWon,
        (isWon) => {
            if (isWon) {
                setPlanted((times) => times + 1);
            }
        },
    );

    return (
        <div class={styles.road}>
            <div
                ref={view}
                class={styles.view}
                onScroll={() => setTop(view.scrollTop)}
                onPointerDown={takeOver}
                onWheel={takeOver}
            >
                <div class={styles.climb} style={{ height: `${props.climb.height}px` }}>
                    <svg
                        ref={lines}
                        class={styles.lines}
                        viewBox={`0 0 ${WIDTH} ${props.climb.height}`}
                        aria-hidden="true"
                    >
                        <path class={styles.open} d={props.climb.open} />
                        <path d={props.climb.base} />
                        <Show when={knownTo() > props.pos}>
                            <path class={styles.known} d={props.climb.wayTo(knownTo())} />
                        </Show>
                        <path class={styles.walked} d={props.climb.wayTo(props.pos)} />
                    </svg>
                    <ol ref={list}>
                        <Index each={props.climb.stations}>
                            {(station, i) => (
                                <Stop
                                    station={station()}
                                    state={i <= props.pos ? "passed" : i <= knownTo() ? "known" : "ahead"}
                                    left={i === Math.floor(props.pos) + 1 ? station().at - props.digits : 0}
                                    today={props.today}
                                    isBare={isBare()}
                                    planted={planted()}
                                />
                            )}
                        </Index>
                    </ol>
                    <div
                        class={styles.rho}
                        data-walking={props.mood === "running" || undefined}
                        data-side={place().x < WIDTH / 2 ? "right" : "left"}
                        style={{ "--x": `${place().x}px`, "--y": `${place().y}px` }}
                    >
                        <Show when={props.digits}>
                            <b class={styles.tag}>{count(props.digits)}</b>
                        </Show>
                        <Rho mood={props.mood} />
                    </div>
                </div>
            </div>
            <Show when={props.isOpen}>
                <button
                    type="button"
                    class={styles.ahead}
                    data-off={height() === 0 || goalY() - top() > 20 || isBare() || undefined}
                    aria-label="Look at your goal"
                    onClick={() => go(eyeOnGoal())}
                >
                    <Flag />
                    {count(goal()?.at ?? 0)}
                </button>
                <JumpButton away={away()} onJump={() => go(eyeOnRho())} />
            </Show>
        </div>
    );
}

interface StopProps {
    station: Station;
    state: "passed" | "known" | "ahead";
    /** How many digits it is away, for the next one. */
    left: number;
    today: DayKey;
    isBare: boolean;
    /** How often its flag was planted, if it is the goal. */
    planted: number;
}

function Stop(props: StopProps) {
    let stone!: HTMLSpanElement;
    const isGoal = () => props.station.flag === "goal";
    const dateOf = (day: DayKey): string =>
        day === props.today
            ? "Today"
            : `${shortDate(day)}${yearOf(day) === yearOf(props.today) ? "" : ` ’${day.slice(2, 4)}`}`;

    const about = (): string => {
        const { at, day } = props.station;

        if (props.state === "passed") {
            return at === 0 ? "" : day ? dateOf(day) : "";
        }

        return isGoal()
            ? "Your goal"
            : props.left > 0
              ? `${count(props.left)} to go`
              : props.state === "known"
                ? "Learned"
                : "";
    };

    // Rho just went past it.
    whenChanged(
        () => props.state === "passed",
        (isPassed) => {
            if (isPassed) {
                cheer(stone, 0);
                sparks(stone, "var(--go)");
            }
        },
    );
    whenChanged(
        () => isGoal() && props.planted,
        (times) => {
            if (times) {
                cheer(stone, 180);
                setTimeout(() => sparks(stone, "#ff5a6e"), 220);
            }
        },
    );

    return (
        <li
            data-state={props.state}
            data-side={props.station.side}
            data-goal={isGoal() || undefined}
            style={{ "--x": `${props.station.x}px`, "--y": `${props.station.y}px` }}
        >
            <svg
                class={styles.thing}
                style={{ left: `${props.station.thing.x}px`, width: `${props.station.thing.size}px` }}
                viewBox="0 0 100 100"
                aria-hidden="true"
                innerHTML={THINGS[props.station.thing.kind]}
            />
            <span ref={stone} class={styles.stone}>
                <Show when={props.state === "passed" && props.station.at > 0}>
                    <TickIcon />
                </Show>
                <Show when={props.station.flag && !(isGoal() && props.isBare)}>
                    <span class={styles.flag}>
                        <Show when={isGoal() && props.planted} keyed fallback={<Flag />}>
                            <Flag planted />
                        </Show>
                    </span>
                </Show>
            </span>
            <p>
                <b>{props.station.at === 0 ? "Start" : count(props.station.at)}</b>
                <Show when={about()}>
                    <span>{about()}</span>
                </Show>
            </p>
        </li>
    );
}
