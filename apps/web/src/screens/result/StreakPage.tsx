import { addDays, daysBetween, FIRST_WORN, headbandFor, type PiDigits, streakStep } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { heatOf } from "../../lib/heat";
import { isCalm } from "../../lib/motion";
import { between } from "../../lib/random";
import { startShow } from "../../lib/show";
import { TickIcon } from "../../ui/icons";
import { onKey } from "../../ui/onKey";
import { Rho } from "../../ui/Rho";
import { FreezeArt } from "../../ui/rewardArt";
import { ease, flame, overshoot } from "../streak/flame";
import hearth from "../streak/Hearth.module.scss";
import { Actions } from "./Actions";
import type { ResultProps } from "./endings";
import { Gifts } from "./Gifts";
import styles from "./StreakPage.module.scss";

const DAYS = [..."MTWTFSS"];
/** A Monday to count the days of the week from. */
const MONDAY = "2024-01-01";
/** How long everything takes after the flame has caught, in seconds. */
const AFTER = 2.3;
/** When what the day brings comes up, and how long that takes. */
const GIFTS = { at: 2, long: 0.6 } as const;

/** A digit of the count, and when it rolls after the flame has caught; null when it stays. */
interface Reel {
    digit: string;
    at: number | null;
}

/** Digits that change roll one after another from the right. A count that gets longer rolls all of them. */
function reelsOf(shown: string, other: string): Reel[] {
    const moves = [...shown].map((digit, i) => shown.length !== other.length || digit !== other[i]);

    return [...shown].map((digit, i) => ({
        digit,
        at: moves[i] ? 0.04 + 0.075 * moves.slice(i + 1).filter(Boolean).length : null,
    }));
}

/** Where the streak begins in the week, from 0 for Monday. Frozen days are in it but don't add to it. */
function firstOf(weekday: number, streak: number, isFrozen: (i: number) => boolean): number {
    let first = weekday;
    let left = streak - 1;

    while (first > 0 && left > 0) {
        first--;
        left -= isFrozen(first) ? 0 : 1;
    }

    return first;
}

/** The first run of the day that reached its goal lights the flame. */
export function StreakPage(props: ResultProps & { pi: PiDigits }) {
    const { streak, today, forgiven, longest } = props.outcome.after;
    const heat = heatOf(streak);
    const weekday = daysBetween(MONDAY, today.day) % 7;
    const isFrozen = (i: number): boolean => forgiven.has(addDays(today.day, i - weekday));
    /** Only this week counts here, however long the streak is. */
    const first = firstOf(weekday, streak, isFrozen);
    /** What this day brings, if the streak was never this long before. */
    const step = longest > props.outcome.before.longest ? streakStep(longest) : null;
    const band = step && headbandFor(step.days);
    const [was, is] = [reelsOf(count(streak - 1), count(streak)), reelsOf(count(streak), count(streak - 1))];
    const [ready, setReady] = createSignal(false);
    const show = startShow();
    const olds: HTMLElement[] = [];
    const news: HTMLElement[] = [];
    const days: HTMLElement[] = [];
    let canvas!: HTMLCanvasElement;
    let glow!: HTMLElement;
    let top!: HTMLDivElement;
    let number!: HTMLDivElement;
    let label!: HTMLHeadingElement;
    let week!: HTMLDivElement;
    let track!: HTMLElement;
    let fill!: HTMLElement;
    let ring!: HTMLElement;
    let tick!: HTMLElement;
    let gifts: HTMLDivElement | undefined;

    const drawCount = (age: number, power: number): void => {
        const light = ease(age, 0.1, 0.3);
        const last = Math.max(...is.map(({ at }) => at ?? 0));
        const landed = Math.max(0, age - last - 0.26);
        const dip = ease(age, -0.34, 0) * (1 - ease(age, 0, 0.1));

        for (const [i, { at }] of was.entries()) {
            const el = olds[i];

            if (el) {
                el.style.transform =
                    at === null ? "" : `translateY(${-110 * ease(age, at - 0.02, at + 0.22)}%)`;
                el.style.opacity = String(1 - (at === null ? light : ease(age, at + 0.06, at + 0.22)));
            }
        }

        for (const [i, { at }] of is.entries()) {
            const el = news[i];

            if (el) {
                el.style.transform =
                    at === null ? "" : `translateY(${110 * (1 - overshoot(age, at, at + 0.4))}%)`;
                el.style.opacity = String(at === null ? light : 1);
            }
        }

        const bump = (0.08 + 0.08 * power) * Math.exp(-6 * landed) * Math.sin(Math.min(Math.PI, 9 * landed));
        number.style.transform = `scale(${1 - 0.05 * dip + bump})`;
        label.style.opacity = String(ease(age, 0.3, 0.6));
    };

    /** The days pop in from Monday on, the track reaches today, its circle fills and the tick lands. */
    const drawWeek = (age: number, drop: number, before: number): void => {
        const up = ease(age, 0.8, 1.3);
        const wave = ease(age, 1.62, 2.15);

        top.style.transform = `translateY(${drop * (1 - up)}px)`;
        week.style.opacity = String(up);
        week.style.transform = `translateY(${16 * (1 - up)}px)`;

        for (const [i, day] of days.entries()) {
            const at = 0.9 + i * 0.04;
            day.style.opacity = String(ease(age, at, at + 0.12));
            day.style.transform = `translateY(${8 * (1 - ease(age, at, at + 0.25))}px) scale(${0.7 + 0.3 * overshoot(age, at, at + 0.32)})`;
        }

        track.style.transform = `scaleX(${before + (1 - before) * ease(age, 1.3, 1.6)})`;
        track.style.opacity = String(0.3 * ease(age, 1.05, 1.3));
        fill.style.transform = `scale(${overshoot(age, 1.52, 1.82)})`;
        tick.style.opacity = String(ease(age, 1.62, 1.72));
        tick.style.transform = `scale(${0.4 + 0.6 * overshoot(age, 1.62, 1.9)}) rotate(${-14 * (1 - ease(age, 1.62, 1.9))}deg)`;
        ring.style.transform = `scale(${1 + 0.8 * wave})`;
        ring.style.opacity = String(wave > 0 ? 0.7 * (1 - wave) : 0);
    };

    onMount(() => {
        const { draw, lit, power } = flame(canvas, heat, streak, (n) => {
            const from = Math.floor(between(1, 2000));

            return props.pi.slice(from, from + n - 1);
        });
        const below = week.offsetHeight > 0 ? week.offsetHeight + 22 : 0;
        const drop = (below + (gifts ? gifts.offsetHeight + 16 : 0)) / 2;
        const long = lit + (gifts ? GIFTS.at + GIFTS.long + 0.2 : AFTER);
        // The track is there up to yesterday before it reaches today.
        const before = weekday > first ? (weekday - first) / (weekday - first + 1) : 0;
        let frame = 0;
        let caught = false;
        let filled = false;
        let given = false;

        /** One after another, under the week. */
        const drawGifts = (age: number): void => {
            for (const [i, gift] of [...(gifts?.children ?? [])].entries()) {
                const at = GIFTS.at + 0.16 * i;

                if (gift instanceof HTMLElement) {
                    gift.style.opacity = String(ease(age, at, at + 0.16));
                    gift.style.transform = `translateY(${14 * (1 - ease(age, at, at + 0.3))}px) scale(${0.86 + 0.14 * overshoot(age, at, at + 0.4)})`;
                }
            }
        };

        const drawAt = (s: number): void => {
            const age = s - lit;
            draw(s);
            drawCount(age, power);
            drawWeek(age, drop, before);
            drawGifts(age);
            glow.style.opacity = String((0.75 + 0.25 * power) * ease(age, 0, 0.5));

            if (!caught && age >= 0) {
                caught = true;
                feedback("flame");
            }

            if (!filled && age >= 1.6) {
                filled = true;
                feedback("score");
            }

            if (gifts && !given && age >= GIFTS.at) {
                given = true;
                feedback("better");
            }
        };

        void show
            .move(long * 1000, (k) => drawAt(k * long))
            .then(() => {
                const start = performance.now();

                const burn = (): void => {
                    draw(long + (performance.now() - start) / 1000);
                    frame = requestAnimationFrame(burn);
                };

                setReady(true);

                if (!isCalm()) {
                    burn();
                }
            });

        onCleanup(() => {
            show.stop();
            cancelAnimationFrame(frame);
        });
    });

    onKey((event) => {
        if (!["Enter", " ", "Escape"].includes(event.key)) {
            return;
        }

        if (!ready()) {
            event.preventDefault();
            show.hurry();
        } else if (event.key === "Escape") {
            event.preventDefault();
            props.onDone();
        }
    });

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main
            class={styles.page}
            data-gifts={step ? "" : undefined}
            style={{ "--hot": heat.ink, "--hot-edge": heat.edge, "--glow": heat.glow }}
            onClick={() => show.hurry()}
        >
            <div class={styles.middle}>
                <div ref={top} class={styles.top}>
                    <div class={`${hearth.hearth} ${styles.hearth}`} aria-hidden="true">
                        <i ref={glow} />
                        <canvas ref={canvas} />
                    </div>
                    <div ref={number} class={styles.count} aria-hidden="true">
                        <span>
                            <For each={was}>
                                {({ digit }, i) => <i ref={(el) => (olds[i()] = el)}>{digit}</i>}
                            </For>
                        </span>
                        <span>
                            <For each={is}>
                                {({ digit }, i) => <i ref={(el) => (news[i()] = el)}>{digit}</i>}
                            </For>
                        </span>
                    </div>
                    <h1 ref={label} aria-label={`${count(streak)} day streak`}>
                        day streak
                    </h1>
                </div>
                <div
                    ref={week}
                    class={styles.week}
                    style={{ "--first": first, "--today": weekday }}
                    aria-hidden="true"
                >
                    <i ref={track} class={styles.track} />
                    <For each={DAYS}>
                        {(day, i) => (
                            <div
                                ref={(el) => (days[i()] = el)}
                                data-done={(i() >= first && i() < weekday && !isFrozen(i())) || undefined}
                                data-frozen={(i() >= first && i() < weekday && isFrozen(i())) || undefined}
                                data-today={i() === weekday || undefined}
                            >
                                {day}
                                <b>
                                    <Show when={i() === weekday}>
                                        <i ref={ring} class={styles.ring} />
                                        <i ref={fill} class={styles.fill} />
                                    </Show>
                                    <Show when={i() >= first && i() <= weekday}>
                                        <span
                                            ref={(el) => {
                                                if (i() === weekday) {
                                                    tick = el;
                                                }
                                            }}
                                        >
                                            {isFrozen(i()) && i() < weekday ? <FreezeArt /> : <TickIcon />}
                                        </span>
                                    </Show>
                                </b>
                            </div>
                        )}
                    </For>
                </div>
                <Show when={step}>
                    {(brings) => (
                        <div ref={gifts} class={styles.gifts}>
                            <Show when={band}>
                                <p class={styles.band}>
                                    <Rho mood="proud" worn={{ ...FIRST_WORN, band }} />
                                    <span>
                                        <b>New headband</b>
                                        Rho keeps it for good
                                    </span>
                                </p>
                            </Show>
                            <Gifts {...brings()} />
                        </div>
                    )}
                </Show>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
