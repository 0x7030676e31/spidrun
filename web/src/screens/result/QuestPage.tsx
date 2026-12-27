import type { Overview, Quest } from "@spidrun/core";
import { type Accessor, createSignal, For, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { comeIn, isCalm, wait } from "../../lib/motion";
import { inColors } from "../../lib/questLook";
import { startShow } from "../../lib/show";
import { BAR, SHINE } from "../../ui/Bar";
import { Rho } from "../../ui/Rho";
import { QuestRow } from "../quests/QuestRow";
import quests from "../quests/Quests.module.scss";
import { Actions } from "./Actions";
import type { ResultProps } from "./endings";
import { onResultKeys } from "./keys";
import styles from "./QuestPage.module.scss";

/** The page is there and read before the first bar moves. */
const FIRST_LOOK = 500;
/** A breath between a full bar and what it brings. */
const FULL_LOOK = 140;
/** What it brings opens and its bar goes before the next one moves. */
const PAID_LOOK = SHINE + 240;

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
    const moved = inColors(after.quests.today.filter((quest) => quest.share > was(quest).share));
    const done = moved.filter((quest) => quest.done).length;
    const show = startShow();
    /** Rows that have filled up, and rows that can be claimed: one after another. */
    const [filled, setFilled] = createSignal(isCalm() ? moved.length : 0);
    const [paid, setPaid] = createSignal(isCalm() ? moved.length : 0);
    const ready = () => paid() === moved.length;
    let art!: HTMLDivElement;
    let words!: HTMLHeadingElement;
    let list!: HTMLUListElement;

    const now = (quest: Quest, i: Accessor<number>): Quest => {
        if (i() >= filled()) {
            return was(quest);
        }

        // Full first, and only then it pays.
        return i() < paid()
            ? (props.overview.quests.today.find(({ id }) => id === quest.id) ??
                  props.overview.quests.earlier.find(({ id }) => id === quest.id) ?? {
                      ...quest,
                      claimed: true,
                  })
            : { ...quest, done: false };
    };

    const hop = (): void => {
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

    const run = async (): Promise<void> => {
        await show.rest(FIRST_LOOK);

        for (const [i, quest] of moved.entries()) {
            if (show.isFast) {
                break;
            }

            setFilled(i + 1);
            await show.rest(BAR + (quest.done ? FULL_LOOK : 0));

            if (show.isFast) {
                break;
            }

            setPaid(i + 1);

            if (quest.done) {
                feedback("score");
                hop();

                if (i < moved.length - 1) {
                    await show.rest(PAID_LOOK);
                }
            }
        }

        // Hurried: what is left fills together, and then all of it pays.
        if (show.isFast) {
            setFilled(moved.length);
            await wait(BAR + FULL_LOOK);
            setPaid(moved.length);
            feedback("score");
            hop();
        }
    };

    onMount(() => {
        comeIn(art, 0, "translateY(24px) scale(0.86)", 460);
        comeIn(words, 120);
        comeIn(list, 220);
        void run();
        onCleanup(() => show.stop());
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
            onClick={({ target }) => {
                // Claiming one leaves the others at their own pace.
                if (!(target instanceof Element && target.closest("li button"))) {
                    show.hurry();
                }
            }}
        >
            <div class={styles.middle}>
                <div ref={art} class={styles.art}>
                    <Rho mood="cheer" />
                </div>
                <h1 ref={words}>{done === 1 ? "Quest done!" : `${done} quests done!`}</h1>
                <ul ref={list} class={quests.list}>
                    <For each={moved}>
                        {(quest, i) => <QuestRow quest={now(quest, i)} onClaim={props.onClaim} still />}
                    </For>
                </ul>
            </div>
            <Actions {...props} ready={ready()} />
        </main>
    );
}
