import type { Quest } from "@spidrun/core";
import { createSignal, Match, onCleanup, Show, Switch } from "solid-js";

import { counting } from "../../lib/counting";
import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { QUEST_LOOK, questName, questPlace } from "../../lib/questLook";
import { payOf } from "../../lib/questWords";
import { smooth } from "../../lib/timeline";
import { whenChanged } from "../../lib/whenChanged";
import { BAR, Bar, SHINE } from "../../ui/Bar";
import { burst } from "../../ui/burst";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon, TickIcon } from "../../ui/icons";
import { sparks } from "../../ui/sparks";
import { Unfold } from "../../ui/Unfold";
import styles from "./Quests.module.scss";

/** The button is at its largest this long after the bar is full, in ms. */
const POP = 170;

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

/** How far it is. One that is done has nothing left to show on a bar. */
export function QuestBar(props: { quest: Quest; still?: boolean; shines?: boolean; bare?: boolean }) {
    const now = counting(() => props.quest.now, BAR, smooth);
    const place = () =>
        questPlace(props.quest.kind === "speed" ? props.quest : { ...props.quest, now: now() });

    return (
        <>
            <em>{place()}</em>
            <div class={styles.bar}>
                <Unfold when={props.bare ? null : true}>
                    {() => (
                        <Bar
                            class={styles.track}
                            share={props.quest.share}
                            of={props.quest.kind}
                            color="var(--quest)"
                            still={props.still}
                            shines={props.shines}
                        />
                    )}
                </Unfold>
            </div>
        </>
    );
}

/** One quest. It opens while there is something to do for it, and pays from its own button. */
export function QuestRow(props: QuestRowProps) {
    let row!: HTMLLIElement;
    let button: HTMLButtonElement | undefined;
    const quest = () => props.quest;
    const color = () => QUEST_LOOK[quest().kind].color;
    const pays = () => quest().done && !quest().claimed;
    /** It got done in front of the player. */
    const [isFresh, setFresh] = createSignal(false);
    /** The bar is gone, once its light ran along it. */
    const [isBare, setBare] = createSignal(quest().done);
    let shining: ReturnType<typeof setTimeout> | undefined;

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

    whenChanged(
        () => quest().done,
        (isDone) => {
            clearTimeout(shining);

            if (isDone && !isCalm()) {
                shining = setTimeout(() => setBare(true), SHINE);
            } else {
                setBare(isDone);
            }
        },
    );
    onCleanup(() => clearTimeout(shining));

    // Full: a light runs along the bar, the icon jumps, and what it brings opens into its button.
    whenChanged(pays, (isDue) => {
        setFresh(isDue);

        if (!isDue || isCalm()) {
            return;
        }

        row.querySelector("svg")?.animate(
            [
                { transform: "none" },
                { transform: "scale(0.8)", offset: 0.18 },
                { transform: "scale(1.32) rotate(-9deg)", offset: 0.48 },
                { transform: "scale(0.95) rotate(3deg)", offset: 0.76 },
                { transform: "none" },
            ],
            { duration: 620, easing: "ease-out" },
        );
        setTimeout(() => button && sparks(button, color()), POP);
    });

    return (
        <li
            ref={row}
            class={styles.quest}
            data-claimed={quest().claimed || undefined}
            data-fresh={isFresh() || undefined}
            style={{ "--quest": color() }}
        >
            <Show
                when={!quest().done && props.onOpen}
                fallback={
                    <div>
                        <QuestIcon quest={quest()} />
                        <b class={styles.name}>{questName(quest())}</b>
                        <QuestBar quest={quest()} still={props.still} shines={isFresh()} bare={isBare()} />
                        <Switch fallback={<QuestGift quest={quest()} />}>
                            <Match when={quest().claimed}>
                                <span class={styles.tick} role="img" aria-label="Done">
                                    <TickIcon />
                                </span>
                            </Match>
                            <Match when={quest().done}>
                                <button
                                    ref={(el) => (button = el)}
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
                        <b class={styles.name}>{questName(quest())}</b>
                        <QuestBar quest={quest()} />
                        <QuestGift quest={quest()} />
                    </button>
                )}
            </Show>
        </li>
    );
}
