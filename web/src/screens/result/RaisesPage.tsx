import { type PiDigits, type Raise, raisePay } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { MEDAL_NAMES, metalOf } from "../../lib/medalLook";
import { comeIn, rowsIn } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { burst } from "../../ui/burst";
import { NextIcon } from "../../ui/icons";
import { Medal } from "../../ui/Medal";
import { sparks } from "../../ui/sparks";
import { ShareButton } from "../share/ShareButton";
import { Actions } from "./Actions";
import { type Aura, aura } from "./aura";
import type { ResultProps } from "./endings";
import { Gifts } from "./Gifts";
import { onResultKeys } from "./keys";
import styles from "./RaisesPage.module.scss";

const ROW = 60;
/** All of them change in this time, one after another, and none waits longer than `STEP` for the next, in ms. */
const ROUND = 1700;
const STEP = 260;
const ASIDE = 380;
/** How far down the list the one that changes is kept, as a share of what can be seen of it. */
const EYE = 0.55;

/**
 * The chunks that got a better medal, the best one last. Each old medal steps aside for the new one, the list goes along,
 * and the best one ends it.
 */
export function RaisesPage(props: ResultProps & { raises: readonly Raise[]; pi: PiDigits }) {
    const { raises } = props;
    const isAlone = raises.length === 1;
    const step = Math.min(STEP, ROUND / raises.length);
    const best = raises.at(-1)?.to ?? "bronze";
    const [light, deep] = metalOf(best);
    const pay = raisePay(props.outcome.before.medals, props.outcome.after.medals);
    const show = startShow();
    /** How many have changed. */
    const [changed, setChanged] = createSignal(0);
    const [ready, setReady] = createSignal(false);
    const olds: HTMLElement[] = [];
    const news: HTMLElement[] = [];
    let around!: HTMLDivElement;
    let list!: HTMLUListElement;
    let title!: HTMLHeadingElement;
    let paid!: HTMLDivElement;
    let back: Aura | undefined;

    /** Puts each old medal where the new one will be. */
    const inPlace = (old: HTMLElement, now: HTMLElement): string => {
        const [from, to] = [old.getBoundingClientRect(), now.getBoundingClientRect()];
        const [right, down] = [
            to.left + to.width / 2 - from.left - from.width / 2,
            to.top + to.height / 2 - from.top - from.height / 2,
        ];

        return `translate(${right}px, ${down}px) scale(${to.width / from.width})`;
    };

    const change = (raise: Raise, i: number): void => {
        const [old, now] = [olds[i], news[i]];
        const start = old?.style.transform;
        setChanged(i + 1);

        if (!old || !now) {
            return;
        }

        old.style.transform = "";

        if (show.isFast) {
            return;
        }

        old.animate(
            { transform: [start ?? "none", "none"], opacity: [1, 0.6] },
            { duration: ASIDE, easing: "cubic-bezier(0.3, 0.6, 0.3, 1)" },
        );
        now.animate(
            [
                { opacity: 0, transform: "scale(0.5)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
                { opacity: 1, transform: "scale(1.14)", offset: 0.5, easing: "ease-in-out" },
                { opacity: 1, transform: "none" },
            ],
            { duration: 480, delay: 130, fill: "backwards" },
        );
        now.querySelector("svg")?.animate(
            { filter: ["brightness(1)", "brightness(1.9)", "brightness(1)"] },
            { duration: 520, delay: 200, easing: "ease-out" },
        );
        now.querySelector("i")?.animate(
            [
                { transform: "scale(0.5)", opacity: 0 },
                { transform: "scale(0.9)", opacity: 1, offset: 0.25 },
                { transform: `scale(${isAlone ? 1.9 : 1.15})`, opacity: 0 },
            ],
            { duration: 700, delay: 130, easing: "ease-out" },
        );

        const light = { duration: 900, delay: 130, easing: "ease-out" };

        if (isAlone) {
            now.animate(
                { opacity: [0, 1, 0], transform: ["scale(0.6)", "none", "none"] },
                { ...light, pseudoElement: "::after" },
            );
        } else {
            now.closest("li")?.animate(
                { opacity: [0, 1, 0.5] },
                { ...light, fill: "backwards", pseudoElement: "::before" },
            );
        }

        sparks(now, metalOf(raise.to)[0]);
    };

    /** The list goes along with what changes, down to the best one. */
    const follow = (): void => {
        const room = list.scrollHeight - list.clientHeight;

        if (room <= 0) {
            return;
        }

        void show.move(step * raises.length, (k) => {
            list.scrollTop = k * list.scrollHeight - EYE * list.clientHeight;
        });
    };

    /** The best one is there: light and stars burst out of it. */
    const finish = (medal: HTMLElement): void => {
        const { left, top, width, height } = medal.getBoundingClientRect();
        around.style.translate = `${left + width / 2}px ${top + height / 2}px`;
        back?.burst(light);
        feedback("level");

        if (!isAlone) {
            burst(medal, light);
        }

        title.animate(
            { transform: ["none", "scale(1.09)", "scale(0.98)", "none"] },
            { duration: 520, easing: "ease-out" },
        );
    };

    onMount(async () => {
        onCleanup(() => {
            back?.stop();
            show.stop();
        });

        for (const [i, old] of olds.entries()) {
            const now = news[i];

            if (now) {
                old.style.transform = inPlace(old, now);
            }
        }

        comeIn(title, 100, "translateY(14px)", 420);

        const seen = rowsIn(list, list.children, 200, ROW, 380);

        const last = news.at(-1);

        if (last) {
            const { left, top, width, height } = last.getBoundingClientRect();
            around.style.translate = `${left + width / 2}px ${top + height / 2}px`;
            // Circles of digits only around one that has the page to itself.
            back = aura(around, props.pi.slice(1, 400), isAlone ? width / 2 : width, isAlone ? 6 : 0);

            if (isAlone) {
                back.gather(900, light);
            }
        }

        await show.rest(860 + ROW * seen);
        feedback("score");

        if (!show.isFast) {
            follow();
        }

        for (const [i, raise] of raises.entries()) {
            change(raise, i);

            if (i < raises.length - 1) {
                await show.rest(step);
            }
        }

        await show.rest(300);

        if (last && !show.isFast) {
            finish(last);
        }

        await show.rest(420);
        paid.dataset.shown = "";

        if (!show.isFast && pay > 0) {
            comeIn(paid, 0, "translateY(10px) scale(0.9)", 360);
            await show.rest(300);
        }

        setReady(true);
    });

    onResultKeys(
        ready,
        () => show.hurry(),
        () => props.onDone(),
    );

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main
            class={styles.page}
            style={{ "--wash": deep, "--so-far": changed() / raises.length }}
            onClick={() => show.hurry()}
        >
            <div class={styles.wash} />
            <div class={styles.sky} data-over={!isAlone || undefined} aria-hidden="true">
                <div ref={around} class={styles.around} />
            </div>
            <ShareButton corner="right" ready={ready()} what={{ kind: "raises", raises }} />
            <div class={styles.middle}>
                <h1 ref={title}>{isAlone ? "A better medal!" : `${count(raises.length)} better medals!`}</h1>
                <ul ref={list} class={styles.list} data-many={Math.min(4, raises.length)}>
                    <For each={raises}>
                        {({ chunk, from, to }, i) => {
                            const isNew = () => changed() > i();

                            return (
                                <li data-new={isNew() || undefined} style={{ "--metal": metalOf(to)[0] }}>
                                    <span class={styles.words}>
                                        <b>Chunk {count(chunk)}</b>
                                        <small>{MEDAL_NAMES[isNew() ? to : from]}</small>
                                    </span>
                                    <span
                                        ref={(el) => {
                                            olds[i()] = el;
                                        }}
                                        class={styles.old}
                                    >
                                        <Medal medal={from} />
                                    </span>
                                    <NextIcon />
                                    <span
                                        ref={(el) => {
                                            news[i()] = el;
                                        }}
                                        class={styles.now}
                                    >
                                        <i />
                                        <Medal medal={to} />
                                    </span>
                                </li>
                            );
                        }}
                    </For>
                </ul>
            </div>
            <div ref={paid} class={styles.paid} data-none={pay === 0 || undefined}>
                <Gifts coins={pay} chests={[]} />
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
