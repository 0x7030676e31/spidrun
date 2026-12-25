import type { Activity, Quest, QuestKind, Swap } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import type { Reply } from "../../account/account";
import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { QUEST_LOOK, questName } from "../../lib/questLook";
import { payOf } from "../../lib/questWords";
import { Button } from "../../ui/Button";
import { ChestArt } from "../../ui/chestArt";
import { CoinIcon } from "../../ui/icons";
import { Sheet } from "../../ui/Sheet";
import { Unfold } from "../../ui/Unfold";
import type { Place } from "../home/Home";
import { QuestBar, QuestIcon } from "./QuestRow";
import styles from "./QuestSheet.module.scss";
import type { QuestActions } from "./Quests";

/** Where each kind is done. A lesson starts at once. */
const DOORS: Record<Exclude<QuestKind, "learn">, { place: Place; label: string }> = {
    digits: { place: "free", label: "Practice" },
    run: { place: "room", label: "Go to Ranked" },
    mercy: { place: "mercy", label: "Go to No Mercy" },
    row: { place: "room", label: "Go to Ranked" },
    speed: { place: "free", label: "Practice" },
    review: { place: "review", label: "Review" },
    sequence: { place: "sequence", label: "Complete a sequence" },
    chunks: { place: "free", label: "Practice" },
};

const FAILED: Record<Exclude<Reply, "done">, string> = {
    gone: "Something changed on another device. Have another look.",
    away: "No connection, so nothing was swapped.",
};

interface QuestSheetProps extends Omit<QuestActions, "onClaim" | "onClaimAll"> {
    quest: Quest | null;
    coins: number;
    lesson: Activity;
    onStart: (activity: Activity) => void;
    onOpen: (place: Place) => void;
    onClose: () => void;
}

/** An unfinished quest: what it brings, where to do it, and what could come instead. */
export function QuestSheet(props: QuestSheetProps) {
    const held = linger(() => props.quest, 170);

    return (
        <Sheet open={props.quest !== null} cross title={questNameOr(held.shown())} onClose={props.onClose}>
            <Show when={held.shown()} keyed>
                {(quest) => <Inside {...props} quest={quest} />}
            </Show>
        </Sheet>
    );
}

const questNameOr = (quest: Quest | null): string => (quest ? questName(quest) : "");

function Inside(props: Omit<QuestSheetProps, "quest"> & { quest: Quest }) {
    const { quest } = props;
    const [trouble, setTrouble] = createSignal<string | null>(null);
    const [busy, setBusy] = createSignal(false);
    // As it was when the sheet came up: it goes away while its swap is already done.
    const [swap, setSwap] = createSignal(props.swapFor(quest));

    const go = (): void => {
        props.onClose();

        if (quest.kind === "learn") {
            props.onStart(props.lesson);
            return;
        }

        props.onOpen(DOORS[quest.kind].place);
    };

    const take = async (wanted: Swap): Promise<void> => {
        if (busy()) {
            return;
        }

        setBusy(true);
        const reply = await props.onSwap(quest, wanted);
        setBusy(false);

        if (reply === "done") {
            props.onClose();
        } else {
            setTrouble(FAILED[reply]);
            setSwap(props.swapFor(quest));
        }
    };

    return (
        <div class={styles.quest} style={{ "--quest": QUEST_LOOK[quest.kind].color }}>
            <div class={styles.state}>
                <QuestIcon quest={quest} />
                <QuestBar quest={quest} />
                <span class={styles.pay}>
                    {quest.chest ? <ChestArt tier={quest.chest} /> : <CoinIcon />}
                    {quest.chest ? payOf(quest) : count(quest.coins)}
                </span>
            </div>
            <Button kind="main" onClick={go}>
                {quest.kind === "learn" ? "Continue learning" : DOORS[quest.kind].label}
            </Button>
            <Show when={swap()}>
                {(wanted) => (
                    <div class={styles.swap} style={{ "--quest": QUEST_LOOK[wanted().kind].color }}>
                        <QuestIcon quest={wanted()} />
                        <b>{questName(wanted())}</b>
                        <button
                            type="button"
                            aria-label={priceOf(wanted(), props.coins)}
                            disabled={busy() || wanted().cost > props.coins}
                            onClick={() => void take(wanted())}
                        >
                            Swap
                            <Show when={wanted().cost}>
                                {(cost) => (
                                    <span>
                                        <CoinIcon />
                                        {count(cost())}
                                    </span>
                                )}
                            </Show>
                        </button>
                    </div>
                )}
            </Show>
            <Unfold when={trouble()}>
                {(words) => (
                    <p class={styles.trouble} role="alert">
                        {words()}
                    </p>
                )}
            </Unfold>
        </div>
    );
}

function priceOf({ cost }: Swap, coins: number): string {
    if (cost === 0) {
        return "Swap for free";
    }

    return cost > coins
        ? `Costs ${count(cost)}, you have ${count(coins)}`
        : `Swap for ${count(cost)} of your ${count(coins)} decimals`;
}
