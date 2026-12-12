import { compareSplits, personalBest, type RunRecord, recordStats, summarizeDay } from "@spidrun/core";
import { type JSX, Show } from "solid-js";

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
    const rows = () => compareSplits(p.record.splits, p.pbBefore?.splits ?? null, p.bestSegmentsBefore);

    return (
        <div class={styles.results}>
            <div class={styles.hero}>
                <h1 data-result="digits">{p.record.digits}</h1>
                <span class={styles.caption}>digits</span>
            </div>
            <div class={styles.badges}>
                <Show when={isNewPb()}>
                    <p class={styles.pb} data-result="new-pb">
                        New personal best
                    </p>
                </Show>
                <Show when={todayDone()}>
                    <p class={styles.done} data-result="today-done">
                        Today is done
                    </p>
                </Show>
            </div>
            <dl class={styles.stats}>
                <div>
                    <dt>Lives left</dt>
                    <dd data-result="lives">{p.record.livesLeft ?? 0}</dd>
                </div>
                <div>
                    <dt>Time</dt>
                    <dd data-result="duration">{formatClock(p.record.durationMs)}</dd>
                </div>
                <div>
                    <dt>Digits per second</dt>
                    <dd data-result="dps">{stats().dps.toFixed(2)}</dd>
                </div>
                <div>
                    <dt>Accuracy</dt>
                    <dd data-result="accuracy">{Math.round(stats().accuracy * 100)}%</dd>
                </div>
            </dl>
            <Show when={rows().length > 0}>
                <section class={styles.splits} aria-label="Splits">
                    <SplitsTable rows={rows()} />
                </section>
            </Show>
            <button type="button" data-variant="primary" onClick={p.onAgain}>
                Again
            </button>
        </div>
    );
}
