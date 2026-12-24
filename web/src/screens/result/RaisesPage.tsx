import { type Raise, raisePay } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { MEDAL_NAMES, metalOf } from "../../lib/medalLook";
import { comeIn, isCalm } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { smooth } from "../../lib/timeline";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import { Medal } from "../../ui/Medal";
import { onPageKey } from "../../ui/onKey";
import { sparks } from "../../ui/sparks";
import { Actions } from "./Actions";
import type { ResultProps } from "./endings";
import styles from "./RaisesPage.module.scss";

/** More than this don't fit; the best ones are shown. */
const MOST = 6;
/** The old medal turning to light, in ms. */
const TURN = 420;

/** The chunks that got a better medal. Each changes in turn, the best one last. */
export function RaisesPage(props: ResultProps & { raises: readonly Raise[] }) {
    const { raises } = props;
    const shown = raises.slice(-MOST);
    const pay = raisePay(raises);
    const show = startShow();
    /** How many have changed. */
    const [changed, setChanged] = createSignal(0);
    const [ready, setReady] = createSignal(false);
    const arts: HTMLElement[] = [];
    const lights: HTMLElement[] = [];
    let list!: HTMLUListElement;
    let title!: HTMLHeadingElement;
    let paid!: HTMLParagraphElement;

    const change = async (raise: Raise, i: number): Promise<void> => {
        const [art, light] = [arts[i], lights[i]];

        if (!art || !light) {
            return;
        }

        await show.move(TURN, (k) => {
            light.style.opacity = String(0.92 * k ** 2.6);
            art.style.transform = `scale(${1 - 0.1 * smooth(k)})`;
        });
        setChanged(i + 1);
        light.style.opacity = "0";
        art.style.transform = "";

        if (show.isFast) {
            return;
        }

        light.animate({ opacity: [1, 0.6, 0], offset: [0, 0.2, 1] }, { duration: 700, easing: "ease-out" });
        art.animate(
            [
                { transform: "scale(0.9)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
                { transform: "scale(1.12)", offset: 0.38, easing: "ease-in-out" },
                { transform: "scale(0.99)", offset: 0.74, easing: "ease-in-out" },
                { transform: "none" },
            ],
            { duration: 760 },
        );
        sparks(art, metalOf(raise.to)[0]);
        feedback("score");
        await show.rest(480);
    };

    onMount(async () => {
        onCleanup(() => show.stop());
        comeIn(title, 100, "translateY(14px)", 420);

        for (const [i, tile] of [...list.children].entries()) {
            comeIn(tile, 210 + 110 * i, "translateY(14px)", 420);
        }

        await show.rest(760 + 110 * shown.length);

        for (const [i, raise] of shown.entries()) {
            await change(raise, i);
        }

        if (!show.isFast) {
            comeIn(paid, 0, "translateY(10px) scale(0.9)", 360);
            await show.rest(300);
        }

        paid.scrollIntoView({ block: "nearest", behavior: isCalm() ? "instant" : "smooth" });
        setReady(true);
    });

    onPageKey((event) => {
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
        <main class={styles.page} onClick={() => show.hurry()}>
            <div class={styles.middle}>
                <h1 ref={title}>
                    {raises.length === 1 ? "A better medal!" : `${count(raises.length)} better medals!`}
                </h1>
                <ul ref={list} class={styles.list} data-many={Math.min(3, shown.length)}>
                    <For each={shown}>
                        {({ chunk, from, to }, i) => {
                            const isNew = () => changed() > i();
                            const medal = () => (isNew() ? to : from);

                            return (
                                <li data-new={isNew() || undefined}>
                                    <span
                                        ref={(el) => {
                                            arts[i()] = el;
                                        }}
                                        class={styles.art}
                                    >
                                        <Medal medal={medal()} />
                                        <span
                                            ref={(el) => {
                                                lights[i()] = el;
                                            }}
                                            class={styles.light}
                                        >
                                            <Medal medal={medal()} />
                                        </span>
                                    </span>
                                    <b>Chunk {count(chunk)}</b>
                                    <small>{MEDAL_NAMES[medal()]}</small>
                                </li>
                            );
                        }}
                    </For>
                </ul>
                <Show when={raises.length > shown.length}>
                    <p class={styles.more}>and {count(raises.length - shown.length)} more</p>
                </Show>
                <p
                    ref={paid}
                    class={styles.paid}
                    data-shown={ready() || changed() === shown.length || undefined}
                >
                    <CoinIcon />+{count(pay.coins)}
                    <For each={pay.chests.slice(0, MOST)}>{(tier) => <ChestArt tier={tier} />}</For>
                </p>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
