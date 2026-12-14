import { chunkPercent, newChunkDoc } from "@spidrun/core";
import { type JSX, Show } from "solid-js";

import ModeCard from "../components/ModeCard/ModeCard";
import Quests from "../components/Quests/Quests";
import Rho, { type RhoMood } from "../components/Rho/Rho";
import { useAppState } from "../state/AppState";
import styles from "./Home.module.scss";

export default function Home(): JSX.Element {
    const app = useAppState();
    const summary = () => app.todaySummary();
    const hasLearned = (chunk: number) =>
        app.chunks().has(chunk) ||
        app.runs().some((run) => run.mode === "lesson" && run.chunkTarget === chunk);

    const status = (): string => {
        const best = summary().bestRanked;

        return best
            ? `Best today: ${best.digits} ${best.digits === 1 ? "digit" : "digits"}`
            : "No ranked run today";
    };

    const mood = (): RhoMood => {
        if (summary().done) {
            return "proud";
        }

        return app.streak().current > 0 ? "waving" : "happy";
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

    const frontierPercent = (chunk: number): number => chunkPercent(app.chunks().get(chunk) ?? newChunkDoc());

    return (
        <div class={styles.home}>
            <section class={styles.today} aria-label="Today">
                <Rho mood={mood()} size={64} />
                <span class={styles.todayText}>
                    <span class={styles.todayTitle} data-done={summary().done ? "" : undefined}>
                        {summary().done ? "Done today" : "Not done yet"}
                    </span>
                    <span class={styles.muted}>{status()}</span>
                </span>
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
                <Show
                    when={app.frontier()}
                    fallback={
                        <ModeCard href="/chunks" icon="map" title="Learn" detail="All chunks complete" />
                    }
                >
                    {(chunk) => (
                        <ModeCard
                            href={`/chunks/${chunk()}`}
                            icon="map"
                            title={`Chunk ${chunk()}`}
                            detail={hasLearned(chunk()) ? "Continue learning" : "Start learning"}
                            figure={`${frontierPercent(chunk())}%`}
                        />
                    )}
                </Show>
            </div>

            <Quests />
        </div>
    );
}
