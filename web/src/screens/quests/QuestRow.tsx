import type { Quest } from "@spidrun/core";
import { Match, Show, Switch } from "solid-js";

import { counting } from "../../lib/counting";
import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { QUEST_LOOK, questName, questPlace } from "../../lib/questLook";
import { payOf } from "../../lib/questWords";
import { smooth } from "../../lib/timeline";
import { whenChanged } from "../../lib/whenChanged";
import { BAR, Bar } from "../../ui/Bar";
import { burst } from "../../ui/burst";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon, TickIcon } from "../../ui/icons";
import { Unfold } from "../../ui/Unfold";
import styles from "./Quests.module.scss";

interface QuestRowProps {
    quest: Quest;
    onClaim: (quest: Quest) => void;
    /** Without it an unfinished one can only be looked at. */
    onOpen?: (quest: Quest) => void;
    /** Its bar is there from the start, for a page that fills it later. */
    still?: boolean;
}

export const QuestIcon = (props: { quest: Pick<Quest, "kind"> }) => (
    <span class={styles.icon} aria-hidden="true">
        {QUEST_LOOK[props.quest.kind].icon()}
    </span>
);

/** What it brings. */
const QuestGift = (props: { quest: Quest }) => (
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
);

/** How far it is. Once it can be claimed the count has nothing more to say, and what it brings takes its place. */
export function QuestBar(props: { quest: Quest; still?: boolean }) {
    const now = counting(() => props.quest.now, BAR, smooth);
    const place = () =>
        questPlace(props.quest.kind === "speed" ? props.quest : { ...props.quest, now: now() });

    return (
        <span class={styles.rest}>
            <Bar share={props.quest.share} color="var(--quest)" still={props.still} />
            <Show when={props.quest.done} fallback={<em>{place()}</em>}>
                <QuestGift quest={props.quest} />
            </Show>
        </span>
    );
}

/** One quest. It opens while there is something to do for it, and pays from its own button. */
export function QuestRow(props: QuestRowProps) {
    let row!: HTMLLIElement;
    const quest = () => props.quest;

    const claim = (button: HTMLElement): void => {
        feedback("claim");

        if (!quest().chest) {
            burst(button);
        }

        props.onClaim(quest());
    };

    whenChanged(
        () => quest().kind,
        () => comeIn(row, 0, "translateX(18px)", 300),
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
                        <QuestIcon quest={quest()} />
                        <span class={styles.words}>
                            <b>{questName(quest())}</b>
                            <Unfold when={quest().claimed ? null : quest()}>
                                {(open) => <QuestBar quest={open()} still={props.still} />}
                            </Unfold>
                        </span>
                        <Switch fallback={<QuestGift quest={quest()} />}>
                            <Match when={quest().claimed}>
                                <span class={styles.tick} role="img" aria-label="Done">
                                    <TickIcon />
                                </span>
                            </Match>
                            <Match when={quest().done}>
                                <button
                                    type="button"
                                    class={styles.claim}
                                    aria-label={`${quest().chest ? "Open" : "Claim"} ${payOf(quest())}`}
                                    onClick={(event) => claim(event.currentTarget)}
                                >
                                    {quest().chest ? "Open" : "Claim"}
                                </button>
                            </Match>
                        </Switch>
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
                        <QuestGift quest={quest()} />
                    </button>
                )}
            </Show>
        </li>
    );
}
