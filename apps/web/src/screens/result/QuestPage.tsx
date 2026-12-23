import type { Overview, Quest } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { comeIn, isCalm } from "../../lib/motion";
import { startShow } from "../../lib/show";
import { onKey } from "../../ui/onKey";
import { Rho } from "../../ui/Rho";
import { QuestRow } from "../quests/QuestRow";
import quests from "../quests/Quests.module.scss";
import { Actions } from "./Actions";
import type { ResultProps } from "./endings";
import styles from "./QuestPage.module.scss";

/** As long as a bar takes to fill. */
const FILL = 640;

/** The quests a session moved, at least one of them to its end. Each fills up, and then it can be claimed right here. */
export function QuestPage(
    props: ResultProps & {
        /** As it is by now, with what was claimed here. */
        overview: Overview;
        onClaim: (quest: Quest) => void;
    },
) {
    const { before, after } = props.outcome;
    const was = (quest: Quest): Quest =>
        before.quests.today.find(({ id, kind }) => id === quest.id && kind === quest.kind) ?? {
            ...quest,
            now: 0,
            share: 0,
            done: false,
        };
    const moved = after.quests.today.filter((quest) => quest.share > was(quest).share);
    const done = moved.filter((quest) => quest.done).length;
    const show = startShow();
    const [filled, setFilled] = createSignal(isCalm());
    const [ready, setReady] = createSignal(isCalm());
    let art!: HTMLDivElement;
    let words!: HTMLHeadingElement;
    let list!: HTMLUListElement;

    const now = (quest: Quest): Quest => {
        if (!filled()) {
            return was(quest);
        }

        // Full first, and only then it pays.
        return ready()
            ? (props.overview.quests.today.find(({ id }) => id === quest.id) ??
                  props.overview.quests.earlier.find(({ id }) => id === quest.id) ?? {
                      ...quest,
                      claimed: true,
                  })
            : { ...quest, done: false };
    };

    const run = async (): Promise<void> => {
        await show.rest(620);
        setFilled(true);
        await show.rest(FILL);
        setReady(true);
        feedback("score");
        art.animate(
            [
                { transform: "none" },
                { transform: "scale(1.06, 0.9)", offset: 0.2 },
                { transform: "translateY(-14px) scale(0.97, 1.05)", offset: 0.5 },
                { transform: "scale(1.04, 0.95)", offset: 0.8 },
                { transform: "none" },
            ],
            { duration: isCalm() ? 0 : 560, easing: "ease-out" },
        );
    };

    onMount(() => {
        comeIn(art, 0, "translateY(24px) scale(0.86)", 460);
        comeIn(words, 120);
        comeIn(list, 220);
        void run();
        onCleanup(() => show.stop());
    });

    onKey((event) => {
        if (!["Enter", " ", "Escape"].includes(event.key) || document.querySelector("dialog[open]")) {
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
                <div ref={art} class={styles.art}>
                    <Rho mood="cheer" />
                </div>
                <h1 ref={words}>{done === 1 ? "Quest done!" : `${done} quests done!`}</h1>
                <ul ref={list} class={quests.list}>
                    <For each={moved}>
                        {(quest) => <QuestRow quest={now(quest)} onClaim={props.onClaim} />}
                    </For>
                </ul>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
