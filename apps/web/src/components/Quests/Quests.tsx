import { chestClaimed, dailyQuests, type Quest, questProgress } from "@spidrun/core";
import { For, type JSX, Show } from "solid-js";

import { useAppState } from "../../state/AppState";
import Icon from "../Icon/Icon";
import styles from "./Quests.module.scss";

export function questLabel(quest: Quest): string {
    switch (quest.kind) {
        case "digits":
            return `Type ${quest.target} digits`;
        case "target":
            return "Reach today's target in Ranked";
        case "challenge":
            return "Pass the daily challenge";
        case "lesson":
            return "Finish a lesson";
        case "review":
            return "Finish a review chunk";
        case "rankedRun":
            return `Reach ${quest.target} digits in one ranked run`;
        case "cleanChunk":
            return "Type a whole chunk with no mistakes";
    }
}

/** Today's three quests, each with its chest once it's done. */
export default function Quests(): JSX.Element {
    const app = useAppState();
    const todayRuns = () => app.runs().filter((run) => run.localDay === app.today());

    const rows = () =>
        dailyQuests(app.today()).map((quest, slot) => ({
            quest,
            slot,
            ...questProgress(quest, todayRuns(), app.todaySummary()),
            claimed: chestClaimed(app.profile(), app.today(), slot),
        }));

    return (
        <section class={styles.quests} aria-labelledby="quests-title">
            <h2 id="quests-title">Quests</h2>
            <ul>
                <For each={rows()}>
                    {(row) => (
                        <li data-quest={row.quest.kind} data-done={row.done ? "" : undefined}>
                            <div class={styles.text}>
                                <span class={styles.label}>{questLabel(row.quest)}</span>
                                <Show when={row.quest.target > 1}>
                                    <span class={styles.count}>
                                        {Math.min(row.value, row.quest.target)} / {row.quest.target}
                                    </span>
                                </Show>
                            </div>
                            <Show
                                when={row.done}
                                fallback={
                                    <span class={styles.track} aria-hidden="true">
                                        <span
                                            class={styles.fill}
                                            style={{
                                                width: `${(100 * Math.min(row.value, row.quest.target)) / row.quest.target}%`,
                                            }}
                                        />
                                    </span>
                                }
                            >
                                <Show
                                    when={!row.claimed}
                                    fallback={
                                        <span class={styles.opened}>
                                            <Icon name="check" size={16} />
                                            Chest opened
                                        </span>
                                    }
                                >
                                    <a
                                        class={styles.chest}
                                        href={`/chest/${row.slot}`}
                                        aria-label={`Open the chest for ${questLabel(row.quest)}`}
                                    >
                                        <Icon name="gift" size={18} />
                                        Open chest
                                    </a>
                                </Show>
                            </Show>
                        </li>
                    )}
                </For>
            </ul>
        </section>
    );
}
