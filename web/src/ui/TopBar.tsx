import type { Overview } from "@spidrun/core";
import { createEffect, createSignal, on, onCleanup, onMount, Show } from "solid-js";

import { cameraGap } from "../lib/camera";
import { counting } from "../lib/counting";
import { count } from "../lib/format";
import { heatOf } from "../lib/heat";
import type { SyncWords } from "../lib/syncWords";
import { AlertIcon, CoinIcon, FlameIcon, TrophyIcon, WaitIcon } from "./icons";
import { Rho } from "./Rho";
import styles from "./TopBar.module.scss";

const days = (n: number): string => `${count(n)} ${n === 1 ? "day" : "days"}`;

/** Between two of its things, and between them and the camera, in px at least. */
const APART = 12;

/** Whether what is on one side of the camera fits there. */
function hasRoom(side: HTMLElement): boolean {
    const things = [...side.children].map((one) => one.getBoundingClientRect().width + APART);

    return things.reduce((sum, wide) => sum + wide, 0) <= side.clientWidth;
}

interface TopBarProps {
    overview: Overview;
    /** What to say on the portrait about the copy in the account, if anything. */
    sync: SyncWords | null;
    onStreak: () => void;
    onCoins: () => void;
    onBest: () => void;
    onProfile: () => void;
}

export function TopBar(props: TopBarProps) {
    const me = () => props.overview;
    const coins = counting(() => me().coins);
    const best = () => Math.max(me().best.ranked, me().best.mercy);

    /** Beside the phone's camera, when both sides have the room. Else all of it is under the camera. */
    const [isBeside, setBeside] = createSignal(cameraGap() !== null);
    const sides: HTMLElement[] = [];

    const place = (): void => {
        const isUpright = window.innerHeight > window.innerWidth;
        setBeside(cameraGap() !== null && isUpright);
        setBeside(isBeside() && sides.every(hasRoom));
    };

    onMount(() => {
        window.addEventListener("resize", place);
        void document.fonts.ready.then(place);
        onCleanup(() => window.removeEventListener("resize", place));
        createEffect(on([cameraGap, () => me().streak, () => me().coins, best], place));
    });

    return (
        <header
            class={styles.bar}
            data-beside={isBeside() || undefined}
            style={{ "--camera": `${cameraGap() ?? 0}px` }}
        >
            <div ref={(el) => sides.push(el)} class={styles.side}>
                <button
                    type="button"
                    class={styles.stat}
                    data-off={!me().today.done || undefined}
                    aria-label={`Streak: ${days(me().streak)}, ${me().today.done ? "done" : "not done"} today`}
                    onClick={() => props.onStreak()}
                >
                    <FlameIcon lit={me().today.done ? heatOf(me().streak).icon : null} />
                    <b data-stat="streak">{count(me().streak)}</b>
                </button>
                <button
                    type="button"
                    class={styles.stat}
                    aria-label={`${count(me().coins)} decimals to spend`}
                    onClick={() => props.onCoins()}
                >
                    <CoinIcon />
                    <b data-stat="coins">{count(coins())}</b>
                </button>
            </div>
            <div ref={(el) => sides.push(el)} class={styles.side}>
                <button
                    type="button"
                    class={styles.stat}
                    data-off={best() === 0 || undefined}
                    aria-label={`Best run: ${count(best())} digits`}
                    onClick={() => props.onBest()}
                >
                    <TrophyIcon won={best() > 0} />
                    <b data-stat="best">{count(best())}</b>
                </button>
                <button
                    type="button"
                    class={styles.me}
                    style={{ "--into": `${(100 * me().level.into) / me().level.needs}%` }}
                    aria-label={["Profile", `level ${me().level.level}`, props.sync?.title]
                        .filter(Boolean)
                        .join(", ")}
                    onClick={() => props.onProfile()}
                >
                    <span class={styles.face}>
                        <Rho mood="happy" />
                    </span>
                    <b data-stat="level">{me().level.level}</b>
                    <Show when={props.sync?.trouble}>
                        {(trouble) => (
                            <i class={styles.badge} data-trouble={trouble()}>
                                {trouble() === "fail" ? <AlertIcon /> : <WaitIcon />}
                            </i>
                        )}
                    </Show>
                </button>
            </div>
        </header>
    );
}
