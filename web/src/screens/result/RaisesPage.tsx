import { type Raise, raisePay } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { MEDAL_NAMES, metalOf } from "../../lib/medalLook";
import { comeIn } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { NextIcon } from "../../ui/icons";
import { Medal } from "../../ui/Medal";
import { sparks } from "../../ui/sparks";
import { ShareButton } from "../share/ShareButton";
import { Actions } from "./Actions";
import type { ResultProps } from "./endings";
import { Gifts } from "./Gifts";
import { onResultKeys } from "./keys";
import styles from "./RaisesPage.module.scss";

/** Rows that can be seen at once. The ones after them come with the last of these. */
const SEEN = 8;
/** Between one row and the next, in ms. All of them are one round. */
const STEP = 70;
const ASIDE = 380;

/** The chunks that got a better medal. The old medals step aside for the new ones, all in one round. */
export function RaisesPage(props: ResultProps & { raises: readonly Raise[] }) {
    const { raises } = props;
    const pay = raisePay(props.outcome.before.medals, props.outcome.after.medals);
    const show = startShow();
    /** How many have changed. */
    const [changed, setChanged] = createSignal(0);
    const [ready, setReady] = createSignal(false);
    const olds: HTMLElement[] = [];
    const news: HTMLElement[] = [];
    let list!: HTMLUListElement;
    let title!: HTMLHeadingElement;
    let paid!: HTMLDivElement;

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

        if (show.isFast || i >= SEEN) {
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
        sparks(now, metalOf(raise.to)[0]);
    };

    onMount(async () => {
        onCleanup(() => show.stop());

        for (const [i, old] of olds.entries()) {
            const now = news[i];

            if (now) {
                old.style.transform = inPlace(old, now);
            }
        }

        comeIn(title, 100, "translateY(14px)", 420);

        for (const [i, row] of [...list.children].entries()) {
            comeIn(row, 200 + STEP * Math.min(i, SEEN), "translateY(14px)", 380);
        }

        await show.rest(860 + STEP * Math.min(raises.length, SEEN));
        feedback("score");

        for (const [i, raise] of raises.entries()) {
            change(raise, i);

            if (i < SEEN - 1) {
                await show.rest(STEP);
            }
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
        <main class={styles.page} onClick={() => show.hurry()}>
            <ShareButton corner="right" ready={ready()} what={{ kind: "raises", raises }} />
            <div class={styles.middle}>
                <h1 ref={title}>
                    {raises.length === 1 ? "A better medal!" : `${count(raises.length)} better medals!`}
                </h1>
                <ul ref={list} class={styles.list} data-many={Math.min(4, raises.length)}>
                    <For each={raises}>
                        {({ chunk, from, to }, i) => {
                            const isNew = () => changed() > i();

                            return (
                                <li data-new={isNew() || undefined}>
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
