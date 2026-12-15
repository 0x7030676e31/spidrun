import {
    compareSplits,
    type EndReason,
    gradeRanked,
    type LevelGain,
    noMercyMultiplier,
    type RunRecord,
    recordStats,
} from "@spidrun/core";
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
const BAR_MS = 800;
const DETAILS_MS = 400;

type Part = "count" | "target" | "best" | "goal" | "details" | "continue";

interface ResultsProps {
    record: RunRecord;
    pbBefore: RunRecord | null;
    bestSegmentsBefore: number[];
    /** Whether today was already done before this run; the streak flame lights only when this run did it. */
    doneBefore: boolean;
    gain: LevelGain;
    /** How the run ended; No mercy names it. */
    endReason?: EndReason | null;
    feedback: Feedback;
    onRetry?(): void;
    onContinue(): void;
}

/** Only No mercy's endings need saying: the run stopped on the player, not by choice. */
function endLine(record: RunRecord, reason: EndReason | null | undefined): string | null {
    if (record.mode !== "noMercy") {
        return null;
    }

    return reason === "outOfLives" ? "Wrong digit" : reason === "drained" ? "Too slow" : null;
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
            <span class={styles.caption}>{p.digits === 1 ? "digit" : "digits"}</span>
        </div>
    );
}

export default function Results(p: ResultsProps): JSX.Element {
    const app = useAppState();
    const grade = createMemo(() =>
        gradeRanked(p.record, { doneBefore: p.doneBefore, pbBefore: p.pbBefore, goal: app.profile().goal }),
    );
    const rows = () => compareSplits(p.record.splits, p.pbBefore?.splits ?? null, p.bestSegmentsBefore);

    const practice = p.record.mode === "practice";
    const accuracy = () => Math.round(recordStats(p.record).accuracy * 100);
    const parts: Part[] = practice
        ? ["count", "target", "details", "continue"]
        : [
              "count",
              "target",
              "best",
              ...(grade().goal === null ? [] : (["goal"] as const)),
              "details",
              "continue",
          ];
    const at = (part: Part): number => parts.indexOf(part);
    const stageOf: Record<Part, RevealStage> = {
        count: { ms: COUNT_MS },
        target: practice
            ? { ms: BAR_MS }
            : {
                  ms: BAR_MS,
                  onEnd: () => {
                      if (grade().target.reached) {
                          p.feedback.stamp();
                      }
                  },
              },
        best: {
            ms: BAR_MS,
            onEnd: () => {
                if (grade().best.newBest) {
                    p.feedback.fanfare();
                }
            },
        },
        goal: { ms: BAR_MS },
        details: { ms: DETAILS_MS },
        continue: { ms: 0 },
    };

    return (
        <Reveal class={styles.results} stages={parts.map((part) => stageOf[part])}>
            <Stage at={at("count")} class={styles.top}>
                <Rho mood={finishMood(!practice && grade().best.newBest, p.gain)} size={96} />
                <Hero
                    digits={p.record.digits}
                    newBest={!practice && grade().best.newBest}
                    bestStage={at("best")}
                    feedback={p.feedback}
                />
                <Show when={endLine(p.record, p.endReason)}>
                    {(line) => (
                        <p class={styles.ended} data-end-reason>
                            {line()}
                        </p>
                    )}
                </Show>
            </Stage>
            <Show
                when={!practice}
                fallback={
                    <Stage at={at("target")} class={styles.row}>
                        <div class={styles.label}>
                            <span>Accuracy</span>
                            <span data-result="accuracy">{accuracy()}%</span>
                        </div>
                        <Bar label="Accuracy" result="accuracy-bar" value={accuracy()} max={100} />
                    </Stage>
                }
            >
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
            </Show>
            <Stage at={at("details")} class={styles.details}>
                <span>
                    <span data-result="duration">{formatClock(p.record.durationMs)}</span> time
                </span>
                <span>
                    <span data-result="dps">{recordStats(p.record).dps.toFixed(2)}</span> digits/s
                </span>
                <Show when={!practice && rows().length > 0}>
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
                <Show when={p.record.mode === "noMercy" && noMercyMultiplier(p.record.digits) > 1}>
                    <span class={styles.multiplier} data-xp-multiplier>
                        ×{noMercyMultiplier(p.record.digits)} XP
                    </span>
                </Show>
                <StagedXpGain gain={p.gain} at={at("continue")} feedback={p.feedback} />
                <button type="button" data-variant="primary" class={styles.continue} onClick={p.onContinue}>
                    Continue
                </button>
                <Show when={p.onRetry}>
                    {(retry) => (
                        <button type="button" class={styles.continue} onClick={() => retry()()}>
                            Try again
                        </button>
                    )}
                </Show>
            </Stage>
        </Reveal>
    );
}
