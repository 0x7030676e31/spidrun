import { addDays, type Overview } from "@spidrun/core";
import { onMount, Show } from "solid-js";

import type { Reply } from "../../account/account";
import { count } from "../../lib/format";
import { heatOf } from "../../lib/heat";
import { comeIn } from "../../lib/motion";
import { Button } from "../../ui/Button";
import { BarsIcon, NextIcon } from "../../ui/icons";
import { Tile } from "../../ui/Tile";
import scroll from "../home/Page.module.scss";
import { PageHead } from "../profile/PageHead";
import rows from "../profile/Rows.module.scss";
import { ShareButton } from "../share/ShareButton";
import { Freezes } from "./Freezes";
import { Hearth } from "./Hearth";
import { Rewards } from "./Rewards";
import styles from "./Streak.module.scss";

interface StreakProps {
    overview: Overview;
    onRun: () => void;
    onStats: () => void;
    onBuyFreeze: () => Promise<Reply>;
    onBack: () => void;
}

/** Where the streak stands and what today needs. */
function lineOf({ today, streak, longest, forgiven }: Overview): string {
    if (today.done) {
        return "Today is done. See you tomorrow.";
    }

    const run = `Finish a lesson or reach ${count(today.goal)} digits in Ranked`;

    if (streak === 0) {
        return `${run} to start ${longest > 0 ? "a new one" : "one"}.`;
    }

    return forgiven.has(addDays(today.day, -1))
        ? `A freeze kept it yesterday. ${run} to go on.`
        : `${run} to keep it.`;
}

/** Behind the flame in the top bar: the streak, what it brings and the freezes that guard it. */
export function Streak(props: StreakProps) {
    let page!: HTMLElement;
    const me = () => props.overview;
    const heat = () => heatOf(Math.max(1, me().streak));

    onMount(() => {
        for (const [i, part] of [...page.children].entries()) {
            comeIn(part, 40 + 40 * i, i === 0 ? "scale(0.94)" : "translateY(14px)", i === 0 ? 360 : 260);
        }
    });

    return (
        <>
            <PageHead
                title="Streak"
                onBack={props.onBack}
                button={
                    <Show when={me().streak > 0}>
                        <ShareButton what={{ kind: "streak", days: me().streak }} />
                    </Show>
                }
            />
            <main ref={page} class={`${scroll.page} ${styles.streak}`}>
                <section
                    class={styles.now}
                    data-lit={me().today.done || undefined}
                    style={{ "--hot": heat().ink, "--hot-edge": heat().edge, "--glow": heat().glow }}
                >
                    <Hearth streak={Math.max(1, me().streak)} lit={me().today.done} />
                    <div>
                        <h2>
                            <b>{count(me().streak)}</b> day streak
                        </h2>
                        <p>{lineOf(me())}</p>
                        <Show when={!me().today.done}>
                            <Button kind="main" onClick={() => props.onRun()}>
                                Start a run
                            </Button>
                        </Show>
                    </div>
                </section>
                <section>
                    <div class={scroll.title}>
                        <h2>Rewards</h2>
                    </div>
                    <Rewards streak={me().streak} longest={me().longest} />
                    <p class={styles.note}>
                        Rho keeps each headband for good. Days 200, 300 and so on each bring a Prism chest and
                        250 decimals.
                    </p>
                </section>
                <section>
                    <div class={scroll.title}>
                        <h2>Freezes</h2>
                    </div>
                    <Freezes held={me().freezes} coins={me().coins} onBuy={props.onBuyFreeze} />
                </section>
                <div class={rows.rows}>
                    <button type="button" onClick={() => props.onStats()}>
                        <Tile color="#12aa96">
                            <BarsIcon />
                        </Tile>
                        <b class={rows.two}>All your days</b>
                        <NextIcon />
                    </button>
                </div>
            </main>
        </>
    );
}
