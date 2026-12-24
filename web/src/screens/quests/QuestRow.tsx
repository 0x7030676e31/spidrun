import { QUEST_PAY, type Quest } from "@spidrun/core";
import { onMount, Show } from "solid-js";

import { counting } from "../../lib/counting";
import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { QUEST_LOOK, questName, questPlace } from "../../lib/questLook";
import { payOf } from "../../lib/questWords";
import { whenChanged } from "../../lib/whenChanged";
import { burst } from "../../ui/burst";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon, TickIcon } from "../../ui/icons";
import { Unfold } from "../../ui/Unfold";
import styles from "./Quests.module.scss";

/** How long a bar takes to fill, in ms. The styles have it too. */
export const FILL = 900;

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
    const now = counting(() => props.quest.now, FILL);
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

/** What it brings, in the place its bar had. */
function QuestPay(props: { quest: Quest }) {
    let line!: HTMLSpanElement;

    onMount(() => comeIn(line, 0, "translateY(6px)", 260));

    return (
        <span ref={line} class={styles.pay}>
            <Show when={QUEST_PAY[props.quest.level].chest} fallback={<CoinIcon />}>
                {(tier) => <ChestArt tier={tier()} />}
            </Show>
            {payOf(props.quest)}
        </span>
    );
}

/** One quest. It opens while there is something to do for it, and pays from its own button. */
export function QuestRow(props: QuestRowProps) {
    let row!: HTMLLIElement;
    const quest = () => props.quest;
    const isReady = () => quest().done && !quest().claimed;
    const pay = () => QUEST_PAY[quest().level];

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
                        <QuestIcon quest={quest()} done={quest().claimed} />
                        <span class={styles.words}>
                            <span class={styles.name}>
                                <span>
                                    <b>{questName(quest())}</b>
                                    <Unfold when={quest().claimed ? null : quest()}>
                                        {(open) => (
                                            <Show when={open().done} fallback={<QuestBar quest={open()} />}>
                                                <QuestPay quest={open()} />
                                            </Show>
                                        )}
                                    </Unfold>
                                </span>
                                <Show when={isReady()}>
                                    <button
                                        type="button"
                                        aria-label={`${pay().chest ? "Open" : "Claim"} ${payOf(quest())}`}
                                        onClick={(event) => {
                                            const { chest, coins } = pay();
                                            feedback("claim");

                                            if (!chest) {
                                                burst(event.currentTarget, `+${count(coins)} decimals`);
                                            }

                                            props.onClaim(quest());
                                        }}
                                    >
                                        {pay().chest ? "Open" : "Claim"}
                                    </button>
                                </Show>
                                <Show when={quest().claimed}>
                                    <em>Done</em>
                                </Show>
                            </span>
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
