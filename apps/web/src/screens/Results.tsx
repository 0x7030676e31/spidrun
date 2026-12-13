import { compareSplits, gradeRanked, type LevelGain, type RunRecord, recordStats } from "@spidrun/core";
import { createMemo, type JSX, Show } from "solid-js";

import Icon from "../components/Icon/Icon";
import CountUp from "../components/Reveal/CountUp";
import Reveal, { type RevealStage, Stage, useStage } from "../components/Reveal/Reveal";
import Rho, { finishMood } from "../components/Rho/Rho";
import SplitsTable from "../components/SplitsTable/SplitsTable";
import { StagedXpGain } from "../components/XpGain/XpGain";
import type { Feedback } from "../lib/feedback";
import { formatClock } from "../lib/format";
import { useAppState } from "../state/AppState";
import styles from "./Results.module.scss";

const COUNT_MS = 1000;
const COUNT_TICKS = 10;
const BAR_MS = 800;
/** Matches the steps the bars fill in. */
const BAR_TICKS = 6;
const DETAILS_MS = 400;

type Part = "count" | "target" | "best" | "goal" | "details" | "continue";

interface ResultsProps {
    record: RunRecord;
    pbBefore: RunRecord | null;
    bestSegmentsBefore: number[];
    /** Whether today was already done before this run; the streak flame lights only when this run did it. */
    doneBefore: boolean;
    gain: LevelGain;
    feedback: Feedback;
    onContinue(): void;
}

const fill = (value: number, max: number): number =>
    value <= 0 ? 0 : max <= 0 ? 1 : Math.min(1, value / max);

function bestLabel(best: { before: number; newBest: boolean }): string {
    if (best.before > 0) {
        return `Best ${best.before}`;
    }

    return best.newBest ? "First best" : "No best yet";
}

function Bar(p: {
    label: string;
    value: number;
    max: number;
    result: string;
    special?: boolean;
}): JSX.Element {
    return (
        <div class={styles.bar} data-result={p.result} data-special={p.special === true ? "" : undefined}>
            <div
                class={styles.track}
                role="progressbar"
                aria-label={p.label}
                aria-valuemin={0}
                aria-valuemax={p.max}
                aria-valuenow={Math.min(p.value, p.max)}
                style={{ "--fill": String(fill(p.value, p.max)) }}
            />
        </div>
    );
}

/** The count turns gold once the best stage has played, when the run is a new best. */
function Hero(p: { digits: number; newBest: boolean; bestStage: number; feedback: Feedback }): JSX.Element {
    const stage = useStage();

    return (
        <div class={styles.hero} data-gold={p.newBest && stage() > p.bestStage ? "" : undefined}>
            <h1 data-result="digits">
                <CountUp value={p.digits} tiers onTier={(tier) => p.feedback.milestone(tier)} />
            </h1>
            <span class={styles.caption}>digits</span>
        </div>
    );
}

export default function Results(p: ResultsProps): JSX.Element {
    const app = useAppState();
    const grade = createMemo(() =>
        gradeRanked(p.record, { doneBefore: p.doneBefore, pbBefore: p.pbBefore, goal: app.profile().goal }),
    );
    const rows = () => compareSplits(p.record.splits, p.pbBefore?.splits ?? null, p.bestSegmentsBefore);

    const parts: Part[] = [
        "count",
        "target",
        "best",
        ...(grade().goal === null ? [] : (["goal"] as const)),
        "details",
        "continue",
    ];
    const at = (part: Part): number => parts.indexOf(part);
    // A run with no digits fills nothing, so nothing ticks.
    const ticks = (n: number): number => (p.record.digits > 0 ? n : 0);
    const stageOf: Record<Part, RevealStage> = {
        count: { ms: COUNT_MS, ticks: ticks(COUNT_TICKS) },
        target: {
            ms: BAR_MS,
            ticks: ticks(BAR_TICKS),
            onEnd: () => {
                if (grade().target.reached) {
                    p.feedback.stamp();
                }
            },
        },
        best: {
            ms: BAR_MS,
            ticks: ticks(BAR_TICKS),
            onEnd: () => {
                if (grade().best.newBest) {
                    p.feedback.fanfare();
                }
            },
        },
        goal: { ms: BAR_MS, ticks: ticks(BAR_TICKS) },
        details: { ms: DETAILS_MS },
        continue: { ms: 0 },
    };

    return (
        <Reveal class={styles.results} stages={parts.map((part) => stageOf[part])} feedback={p.feedback}>
            <Stage at={at("count")} class={styles.top}>
                <Rho mood={finishMood(grade().best.newBest, p.gain)} size={96} />
                <Hero
                    digits={p.record.digits}
                    newBest={grade().best.newBest}
                    bestStage={at("best")}
                    feedback={p.feedback}
                />
            </Stage>
            <Stage at={at("target")} class={styles.row}>
                <div class={styles.label}>
                    <span>Today's target {grade().target.value}</span>
                    <Show when={grade().target.reached}>
                        <span class={styles.stamp} data-result="today-done">
                            <Show when={grade().target.byThisRun}>
                                <span class={styles.flame} data-result="streak-lit">
                                    <Icon name="flame" size={16} stroke={2.5} fill />
                                </span>
                            </Show>
                            Today done
                        </span>
                    </Show>
                </div>
                <Bar
                    label="Today's target"
                    value={p.record.digits}
                    max={grade().target.value}
                    result="target"
                />
            </Stage>
            <Stage at={at("best")} class={styles.row}>
                <div class={styles.label}>
                    <span>{bestLabel(grade().best)}</span>
                    <Show when={grade().best.newBest}>
                        <span class={styles.newBest} data-result="new-pb">
                            New best!
                        </span>
                    </Show>
                </div>
                <Bar
                    label="Your best"
                    value={p.record.digits}
                    max={grade().best.before}
                    result="best"
                    special={grade().best.newBest}
                />
            </Stage>
            <Show when={grade().goal}>
                {(goal) => (
                    <Stage at={at("goal")} class={styles.row}>
                        <div class={styles.label}>
                            <span>
                                {p.record.digits} of {goal().value} goal
                            </span>
                        </div>
                        <Bar label="Goal" value={p.record.digits} max={goal().value} result="goal" />
                    </Stage>
                )}
            </Show>
            <Stage at={at("details")} class={styles.details}>
                <span>
                    <span data-result="duration">{formatClock(p.record.durationMs)}</span> time
                </span>
                <span>
                    <span data-result="dps">{recordStats(p.record).dps.toFixed(2)}</span> digits/s
                </span>
                <Show when={rows().length > 0}>
                    <details class={styles.splits}>
                        <summary data-marker="icon">
                            <Icon name="forward" size={18} stroke={2.5} />
                            Splits
                        </summary>
                        <SplitsTable rows={rows()} />
                    </details>
                </Show>
            </Stage>
            <Stage at={at("continue")} class={styles.row}>
                <StagedXpGain gain={p.gain} at={at("continue")} feedback={p.feedback} />
                <button type="button" data-variant="primary" class={styles.continue} onClick={p.onContinue}>
                    Continue
                </button>
            </Stage>
        </Reveal>
    );
}
