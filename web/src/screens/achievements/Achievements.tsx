import { type Achievement, type Chest, claimable, type Entry } from "@spidrun/core";
import { createSignal, For, Index, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { comeIn } from "../../lib/motion";
import scroll from "../home/Page.module.scss";
import { PageHead } from "../profile/PageHead";
import { AchievementRow } from "./AchievementRow";
import styles from "./Achievements.module.scss";
import { CollectedSheet } from "./CollectedSheet";

const GROUPS = [
    { id: "learning", name: "Learning" },
    { id: "records", name: "Records" },
] as const;

interface AchievementsProps {
    achievements: readonly Achievement[];
    /** All that wait to be opened. */
    chests: readonly Chest[];
    /** Takes what they pay, and tells what that was. */
    onCollect: (achievements: readonly Achievement[]) => Promise<readonly Entry[]>;
    onChests: (chests: readonly Chest[]) => void;
    onWardrobe: () => void;
    onBack: () => void;
}

/** Things that only ever grow or get better, each with a next target and what it pays. */
export function Achievements(props: AchievementsProps) {
    let page!: HTMLElement;
    const [got, setGot] = createSignal<readonly Entry[] | null>(null);
    const ready = () => props.achievements.filter((one) => claimable(one).length > 0);
    const steps = () => ready().reduce((sum, one) => sum + claimable(one).length, 0);

    const collect = async (achievements: readonly Achievement[]): Promise<void> => {
        const entries = await props.onCollect(achievements);

        if (entries.length > 0) {
            feedback("claim");
            setGot(entries);
        }
    };

    onMount(() => {
        for (const [i, part] of [...page.children].entries()) {
            comeIn(part, 40 + 40 * i, "translateY(14px)", 260);
        }
    });

    return (
        <>
            <PageHead title="Achievements" onBack={props.onBack} />
            <main ref={page} class={`${scroll.page} ${styles.achievements}`}>
                <For each={GROUPS}>
                    {(group, at) => (
                        <section>
                            <div class={scroll.title}>
                                <h2>{group.name}</h2>
                                <Show when={at() === 0 && steps() > 1}>
                                    <button type="button" onClick={() => void collect(ready())}>
                                        Claim all {steps()}
                                    </button>
                                </Show>
                            </div>
                            <ul class={styles.list}>
                                <Index each={props.achievements.filter((one) => one.group === group.id)}>
                                    {(one, i) => (
                                        <AchievementRow
                                            delay={160 + 60 * i}
                                            achievement={one()}
                                            onClaim={() => void collect([one()])}
                                        />
                                    )}
                                </Index>
                            </ul>
                        </section>
                    )}
                </For>
            </main>
            <CollectedSheet
                entries={got()}
                chests={props.chests}
                onChests={(chests) => {
                    setGot(null);
                    props.onChests(chests);
                }}
                onWardrobe={props.onWardrobe}
                onClose={() => setGot(null)}
            />
        </>
    );
}
