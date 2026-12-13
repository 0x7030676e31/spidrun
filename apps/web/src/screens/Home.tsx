import { chunkPercent, newChunkDoc } from "@spidrun/core";
import type { JSX } from "solid-js";

import ModeCard from "../components/ModeCard/ModeCard";
import Quests from "../components/Quests/Quests";
import { useAppState } from "../state/AppState";
import styles from "./Home.module.scss";

export default function Home(): JSX.Element {
    const app = useAppState();
    const summary = () => app.todaySummary();
    const frontier = (): number => app.profile().frontier;

    const status = (): string => {
        const best = summary().bestRanked;

        return best ? `Best today: ${best.digits} digits` : "No ranked run today";
    };

    const challengeAttempts = (): number =>
        app.runs().filter((r) => r.mode === "challenge" && r.localDay === app.today()).length;

    const challengeDetail = (): string | undefined => {
        const attempts = challengeAttempts();

        if (summary().challengePassed) {
            return "Passed";
        }

        return attempts === 0 ? undefined : `${attempts} ${attempts === 1 ? "attempt" : "attempts"} today`;
    };

    const frontierPercent = (): number => chunkPercent(app.chunks().get(frontier()) ?? newChunkDoc());

    return (
        <div class={styles.home}>
            <section class={styles.today} aria-label="Today">
                <span class={styles.todayTitle} data-done={summary().done ? "" : undefined}>
                    {summary().done ? "Done today" : "Not done yet"}
                </span>
                <span class={styles.muted}>{status()}</span>
            </section>

            <div class={styles.cards}>
                <ModeCard
                    primary
                    href="/ranked"
                    icon="trophy"
                    title="Ranked"
                    detail="Digits to reach today"
                    figure={String(app.threshold())}
                />
                <ModeCard
                    href="/challenge"
                    icon="calendar-check"
                    title="Daily challenge"
                    detail={challengeDetail()}
                />
                <ModeCard
                    href={`/chunks/${frontier()}`}
                    icon="map"
                    title={`Chunk ${frontier()}`}
                    detail="Continue learning"
                    figure={`${frontierPercent()}%`}
                />
            </div>

            <Quests />
        </div>
    );
}
