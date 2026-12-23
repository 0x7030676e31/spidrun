import { QUEST_PAY, type Quest } from "@spidrun/core";
import { createEffect, on, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { QUEST_LOOK, questName, questPlace } from "../../lib/questLook";
import { burst } from "../../ui/burst";
import { TickIcon } from "../../ui/icons";
import styles from "./Quests.module.scss";

interface QuestRowProps {
    quest: Quest;
    onClaim: (quest: Quest) => void;
    /** Without it an unfinished one can only be looked at. */
    onOpen?: (quest: Quest) => void;
}

export function QuestIcon(props: { quest: Pick<Quest, "kind">; done?: boolean }) {
    return (
        <span class={styles.icon} aria-hidden="true">
            {props.done ? <TickIcon /> : QUEST_LOOK[props.quest.kind].icon()}
        </span>
    );
}

/** How far it is. */
export function QuestBar(props: { quest: Quest }) {
    return (
        <span class={styles.rest}>
            <span class={styles.bar} aria-hidden="true">
                <i
                    data-any={props.quest.share > 0 || undefined}
                    style={{ width: `${100 * props.quest.share}%` }}
                />
            </span>
            <em>{questPlace(props.quest)}</em>
        </span>
    );
}

/** One quest. It opens while there is something to do for it, and pays from its own button. */
export function QuestRow(props: QuestRowProps) {
    let row!: HTMLLIElement;
    const quest = () => props.quest;
    const isReady = () => quest().done && !quest().claimed;
    const pay = () => QUEST_PAY[quest().level];

    createEffect(
        on(
            () => quest().kind,
            () => comeIn(row, 0, "translateX(18px)", 300),
            { defer: true },
        ),
    );

    createEffect(
        on(
            () => quest().claimed,
            (isClaimed) => {
                if (isClaimed && !isCalm()) {
                    row.querySelector(`.${styles.icon}`)?.animate(
                        [
                            { transform: "scale(0.6)" },
                            { transform: "scale(1.16)", offset: 0.5 },
                            { transform: "none" },
                        ],
                        { duration: 360, easing: "ease-out" },
                    );
                }
            },
            { defer: true },
        ),
    );

    return (
        <li
            ref={row}
            class={styles.quest}
            data-claimed={quest().claimed || undefined}
            style={{ "--quest": QUEST_LOOK[quest().kind].color }}
        >
            <Show
                when={!quest().done && props.onOpen}
                fallback={
                    <div>
                        <QuestIcon quest={quest()} done={quest().claimed} />
                        <span class={styles.words}>
                            <span class={styles.name}>
                                <b>{questName(quest())}</b>
                                <Show when={isReady()}>
                                    <button
                                        type="button"
                                        onClick={(event) => {
                                            const { chest, coins } = pay();
                                            feedback("claim");

                                            if (!chest) {
                                                burst(event.currentTarget, `+${count(coins)} decimals`);
                                            }

                                            props.onClaim(quest());
                                        }}
                                    >
                                        {pay().chest ? "Open" : `Claim ${count(pay().coins)}`}
                                    </button>
                                </Show>
                                <Show when={quest().claimed}>
                                    <em>Done</em>
                                </Show>
                            </span>
                            <Show when={!quest().done}>
                                <QuestBar quest={quest()} />
                            </Show>
                        </span>
                    </div>
                }
            >
                {(onOpen) => (
                    <button type="button" onClick={() => onOpen()(quest())}>
                        <QuestIcon quest={quest()} />
                        <span class={styles.words}>
                            <b>{questName(quest())}</b>
                            <QuestBar quest={quest()} />
                        </span>
                    </button>
                )}
            </Show>
        </li>
    );
}
