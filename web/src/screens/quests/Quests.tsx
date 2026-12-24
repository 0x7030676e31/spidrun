import type { Activity, Overview, Quest, Swap } from "@spidrun/core";
import { createSignal, Index } from "solid-js";

import type { Reply } from "../../account/account";
import { feedback } from "../../lib/feedback";
import { questPlace } from "../../lib/questLook";
import { payOfAll } from "../../lib/questWords";
import { burst } from "../../ui/burst";
import { GiftIcon } from "../../ui/icons";
import { Unfold } from "../../ui/Unfold";
import type { Place } from "../home/Home";
import { QuestRow } from "./QuestRow";
import { QuestSheet } from "./QuestSheet";
import styles from "./Quests.module.scss";

/** What can be done with quests. */
export interface QuestActions {
    onClaim: (quest: Quest) => void;
    /** Takes what several pay. Their chests go to the others that wait. */
    onClaimAll: (quests: readonly Quest[]) => void;
    swapFor: (quest: Quest) => Swap | null;
    onSwap: (quest: Quest, swap: Swap) => Promise<Reply>;
}

interface QuestsProps extends QuestActions {
    overview: Overview;
    /** The next lesson. */
    lesson: Activity;
    onStart: (activity: Activity) => void;
    onOpen: (place: Place) => void;
}

/** Today's three, and what is left to claim from the days before. */
export function Quests(props: QuestsProps) {
    const quests = () => props.overview.quests;
    const [looking, setLooking] = createSignal<Quest | null>(null);

    return (
        <section class={styles.quests}>
            <h2>Quests</h2>
            <Unfold when={quests().earlier.length > 0 ? quests().earlier : null}>
                {(earlier) => <Earlier quests={earlier()} onClaim={props.onClaimAll} />}
            </Unfold>
            <ul
                class={styles.list}
                style={{
                    "--count-width": `${Math.max(...quests().today.map((quest) => questPlace({ ...quest, now: quest.target }).length))}ch`,
                }}
            >
                <Index each={quests().today}>
                    {(quest) => <QuestRow quest={quest()} onClaim={props.onClaim} onOpen={setLooking} />}
                </Index>
            </ul>
            <QuestSheet
                quest={looking()}
                coins={props.overview.coins}
                lesson={props.lesson}
                swapFor={props.swapFor}
                onSwap={props.onSwap}
                onStart={props.onStart}
                onOpen={props.onOpen}
                onClose={() => setLooking(null)}
            />
        </section>
    );
}

function Earlier(props: { quests: readonly Quest[]; onClaim: QuestActions["onClaimAll"] }) {
    return (
        <div class={styles.earlier} style={{ "--quest": "#ffb000" }}>
            <div>
                <span class={styles.icon} aria-hidden="true">
                    <GiftIcon />
                </span>
                <span class={styles.words}>
                    <span class={styles.name}>
                        <span>
                            <b>Finished earlier</b>
                            <small>{payOfAll(props.quests)}</small>
                        </span>
                        <button
                            type="button"
                            onClick={(event) => {
                                feedback("claim");
                                burst(event.currentTarget);
                                props.onClaim(props.quests);
                            }}
                        >
                            Claim
                        </button>
                    </span>
                </span>
            </div>
        </div>
    );
}
