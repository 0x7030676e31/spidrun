import { createSignal, For, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { type Reached, TRACK_LOOK, trackTarget } from "../../lib/trackLook";
import { TickIcon } from "../../ui/icons";
import { onPageKey } from "../../ui/onKey";
import { Actions } from "./Actions";
import type { ResultProps } from "./endings";
import styles from "./ReachedPage.module.scss";

/** More than this don't fit on a small phone. */
const MOST = 5;
/** Until the first one comes in, from one to the next, and what each takes, in ms. */
const FIRST = 180;
const NEXT = 260;
const EACH = 1050;

/** The achievements a session reached. Each comes in, fills up its bar and gets its tick, one after another. */
export function ReachedPage(props: ResultProps & { steps: readonly Reached[] }) {
    const { steps } = props;
    const shown = steps.slice(0, MOST);
    const show = startShow();
    const [ready, setReady] = createSignal(show.isFast);
    let title!: HTMLHeadingElement;
    let rest!: HTMLParagraphElement;

    onMount(async () => {
        onCleanup(() => show.stop());
        comeIn(title, 0, "translateY(14px)", 380);
        await show.rest(FIRST + NEXT * (shown.length - 1) + EACH - 260);
        feedback("score");

        if (!show.isFast) {
            comeIn(rest, 0, "translateY(10px)", 320);
        }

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
        <main class={styles.page} data-over={ready() || undefined} onClick={() => show.hurry()}>
            <div class={styles.middle}>
                <h1 ref={title}>
                    {steps.length === 1 ? "Achievement!" : `${count(steps.length)} achievements!`}
                </h1>
                <ul data-alone={steps.length === 1 || undefined}>
                    <For each={shown}>
                        {(step, i) => (
                            <li
                                style={{
                                    "--track-color": TRACK_LOOK[step.id].color,
                                    "--at": `${FIRST + NEXT * i()}ms`,
                                    "--from": step.from,
                                }}
                            >
                                <span class={styles.icon} aria-hidden="true">
                                    {TRACK_LOOK[step.id].icon()}
                                </span>
                                <b>{TRACK_LOOK[step.id].name}</b>
                                <b class={styles.target}>{trackTarget(step.id, step.at)}</b>
                                <span class={styles.bar} aria-hidden="true">
                                    <i />
                                </span>
                                <span class={styles.tick} aria-hidden="true">
                                    <TickIcon />
                                </span>
                            </li>
                        )}
                    </For>
                </ul>
                <p ref={rest}>
                    <Show when={steps.length > MOST}>And {count(steps.length - MOST)} more. </Show>
                    {steps.length === 1 ? "Its reward is" : "The rewards are"} waiting in Achievements.
                </p>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
