import type { Quest } from "@spidrun/core";
import { Show } from "solid-js";

import { counting } from "../../lib/counting";
import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { QUEST_LOOK, questName, questPlace } from "../../lib/questLook";
import { payOf } from "../../lib/questWords";
import { smooth } from "../../lib/timeline";
import { whenChanged } from "../../lib/whenChanged";
import { burst } from "../../ui/burst";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon, TickIcon } from "../../ui/icons";
import { Unfold } from "../../ui/Unfold";
import styles from "./Quests.module.scss";

/** How long a bar takes to fill, in ms. The styles have it too, and ease it like `smooth`. */
export const FILL = 1500;

interface QuestRowProps {
    quest: Quest;
    onClaim: (quest: Quest) => void;
    /** Without it an unfinished one can only be looked at. */
    onOpen?: (quest: Quest) => void;
}

export const QuestIcon = (props: { quest: Pick<Quest, "kind"> }) => (
    <span class={styles.icon} aria-hidden="true">
        {QUEST_LOOK[props.quest.kind].icon()}
    </span>
);

/** What it brings, and a tick once that was taken. It stands on the left, but the name is read first. */
function QuestGift(props: { quest: Quest }) {
    return (
        <Show
            when={!props.quest.claimed}
            fallback={
                <span class={styles.icon} aria-hidden="true">
                    <TickIcon />
                </span>
            }
        >
            <span class={styles.gift} role="img" aria-label={payOf(props.quest)}>
                <Show
                    when={props.quest.chest}
                    fallback={
                        <>
                            <CoinIcon />
                            <b>{count(props.quest.coins)}</b>
                        </>
                    }
                >
                    {(tier) => <ChestArt tier={tier()} />}
                </Show>
            </span>
        </Show>
    );
}

/** How far it is. */
export function QuestBar(props: { quest: Quest }) {
    const now = counting(() => props.quest.now, FILL, smooth);
    const place = () =>
        questPlace(props.quest.kind === "speed" ? props.quest : { ...props.quest, now: now() });

    return (
        <span class={styles.rest}>
            <span class={styles.bar} aria-hidden="true">
                <i
                    data-any={props.quest.share > 0 || undefined}
                    style={{ width: `${100 * props.quest.share}%` }}
                />
            </span>
            <em data-full={questPlace({ ...props.quest, now: props.quest.target })}>
                <span>{place()}</span>
            </em>
        </span>
    );
}

/** One quest. It opens while there is something to do for it, and pays from its own button. */
export function QuestRow(props: QuestRowProps) {
    let row!: HTMLLIElement;
    const quest = () => props.quest;
    const isReady = () => quest().done && !quest().claimed;

    whenChanged(
        () => quest().kind,
        () => comeIn(row, 0, "translateX(18px)", 300),
    );

    whenChanged(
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
                        <span class={styles.words}>
                            <span class={styles.name}>
                                <span>
                                    <b>{questName(quest())}</b>
                                    <Unfold when={quest().claimed ? null : quest()}>
                                        {(open) => <QuestBar quest={open()} />}
                                    </Unfold>
                                </span>
                                <Show when={isReady()}>
                                    <button
                                        type="button"
                                        aria-label={`${quest().chest ? "Open" : "Claim"} ${payOf(quest())}`}
                                        onClick={(event) => {
                                            feedback("claim");

                                            if (!quest().chest) {
                                                burst(event.currentTarget);
                                            }

                                            props.onClaim(quest());
                                        }}
                                    >
                                        {quest().chest ? "Open" : "Claim"}
                                    </button>
                                </Show>
                                <Show when={quest().claimed}>
                                    <em>Done</em>
                                </Show>
                            </span>
                        </span>
                        <QuestGift quest={quest()} />
                    </div>
                }
            >
                {(onOpen) => (
                    <button type="button" onClick={() => onOpen()(quest())}>
                        <span class={styles.words}>
                            <b>{questName(quest())}</b>
                            <QuestBar quest={quest()} />
                        </span>
                        <QuestGift quest={quest()} />
                    </button>
                )}
            </Show>
        </li>
    );
}
