import {
    compareSplits,
    goalFraction,
    personalBest,
    type RunRecord,
    recordStats,
    summarizeDay,
} from "@spidrun/core";
import { type JSX, Show } from "solid-js";

import Icon from "../components/Icon/Icon";
import CountUp from "../components/Reveal/CountUp";
import Reveal from "../components/Reveal/Reveal";
import SplitsTable from "../components/SplitsTable/SplitsTable";
import { formatClock } from "../lib/format";
import { useAppState } from "../state/AppState";
import styles from "./Results.module.scss";

interface ResultsProps {
    record: RunRecord;
    pbBefore: RunRecord | null;
    bestSegmentsBefore: number[];
    onAgain(): void;
}

export default function Results(p: ResultsProps): JSX.Element {
    const app = useAppState();
    const stats = (): ReturnType<typeof recordStats> => recordStats(p.record);
    const isNewPb = (): boolean =>
        personalBest(p.pbBefore ? [p.pbBefore, p.record] : [p.record]) === p.record;
    const todayDone = (): boolean => summarizeDay(app.today(), [...app.runs(), p.record]).done;
    const goal = (): number | null => app.profile().goal;
    const rows = () => compareSplits(p.record.splits, p.pbBefore?.splits ?? null, p.bestSegmentsBefore);

    return (
        <Reveal class={styles.results}>
            <div class={styles.hero}>
                <h1 data-result="digits">
                    <CountUp value={p.record.digits} />
                </h1>
                <span class={styles.caption}>digits</span>
            </div>
            <div class={styles.badges} data-reveal>
                <Show when={isNewPb()}>
                    <p class={styles.pb} data-result="new-pb">
                        New personal best
                    </p>
                </Show>
                <Show when={todayDone()}>
                    <p class={styles.done} data-result="today-done">
                        <span class={styles.flame}>
                            <Icon name="flame" size={16} stroke={2.5} fill />
                        </span>
                        Today is done
                    </p>
                </Show>
            </div>
            <Show when={goal()}>
                {(target) => (
                    <div class={styles.goal} data-reveal data-result="goal">
                        <div
                            class={styles.goalTrack}
                            role="progressbar"
                            aria-label="Goal"
                            aria-valuemin={0}
                            aria-valuemax={target()}
                            aria-valuenow={Math.min(p.record.digits, target())}
                            style={{ "--fill": String(goalFraction(p.record.digits, target()) ?? 0) }}
                        />
                        <span>
                            {p.record.digits} of {target()} goal
                        </span>
                    </div>
                )}
            </Show>
            <dl class={styles.stats}>
                <div data-reveal>
                    <dt>Lives left</dt>
                    <dd data-result="lives">{p.record.livesLeft ?? 0}</dd>
                </div>
                <div data-reveal>
                    <dt>Time</dt>
                    <dd data-result="duration">{formatClock(p.record.durationMs)}</dd>
                </div>
                <div data-reveal>
                    <dt>Digits per second</dt>
                    <dd data-result="dps">{stats().dps.toFixed(2)}</dd>
                </div>
                <div data-reveal>
                    <dt>Accuracy</dt>
                    <dd data-result="accuracy">{Math.round(stats().accuracy * 100)}%</dd>
                </div>
            </dl>
            <Show when={rows().length > 0}>
                <section class={styles.splits} aria-label="Splits" data-reveal>
                    <SplitsTable rows={rows()} />
                </section>
            </Show>
            <button type="button" data-variant="primary" onClick={p.onAgain}>
                Again
            </button>
        </Reveal>
    );
}
