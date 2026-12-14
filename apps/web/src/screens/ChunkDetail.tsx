import { useParams } from "@solidjs/router";
import {
    type BreaksSetting,
    CHUNK_SIZE,
    type ChunkLayout,
    chunkLessonPieces,
    chunkPercent,
    chunkRange,
    cleanPasses,
    creditedDigits,
    DEFAULT_BREAKS,
    type DigitRange,
    formatChunkLayout,
    groupsOf,
    keypadGrid,
    LayoutError,
    type LegendaryOutcome,
    type LevelGain,
    legendaryOutcome,
    legendaryRunConfig,
    lessonRecord,
    levelGain,
    newChunkDoc,
    parseChunkLayout,
    practiceRunConfig,
    type RunRecord,
    recordStats,
    sectionLessonPieces,
    sectionsOf,
    updateBreaksSetting,
} from "@spidrun/core";
import { createMemo, createSignal, For, type JSX, Match, Show, Switch } from "solid-js";

import Icon from "../components/Icon/Icon";
import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page from "../components/Page/Page";
import PatternView from "../components/PatternView/PatternView";
import CountUp from "../components/Reveal/CountUp";
import Reveal, { type RevealStage, Stage } from "../components/Reveal/Reveal";
import XpGain, { StagedXpGain } from "../components/XpGain/XpGain";
import { createProfileFeedback, type Feedback } from "../lib/feedback";
import { swapView } from "../lib/transitions";
import { useAppState } from "../state/AppState";
import { type Clock, systemClock } from "../state/runController";
import styles from "./ChunkDetail.module.scss";
import LessonRun, { type LessonSession } from "./LessonRun";
import PracticeRun, { profileSession, type Session } from "./PracticeRun";

const RUN_UP_DIGITS = 20;
const COUNT_STAGE: RevealStage = { ms: 1000 };
const LAST_STAGE: RevealStage = { ms: 300 };
/** Digits shown faded before a run-up starts. */
const RUN_UP_CONTEXT = 40;

interface ChunkDetailProps {
    clock?: Clock;
    feedback?: Feedback;
}

const passed = (record: RunRecord): boolean => legendaryOutcome(record).kind === "passed";
const rangeLabel = (range: DigitRange): string => `${range.from}–${range.to}`;
/** For accessible names: screen readers read an en dash inconsistently. */
const rangeSpeech = (range: DigitRange): string => `${range.from} to ${range.to}`;

function outcomeCopy(record: RunRecord): { title: string; detail: string } {
    const outcome: LegendaryOutcome = legendaryOutcome(record);

    switch (outcome.kind) {
        case "passed":
            return {
                title: "Legendary!",
                detail: `All 100 digits in ${(record.durationMs / 1000).toFixed(1)} s`,
            };
        case "wrong":
            return { title: "Not this time", detail: `Wrong digit at ${outcome.at} of 100` };
        case "timeLimit":
            return { title: "Out of time", detail: `${outcome.digits} of 100 in 50 s` };
        case "quit":
            return { title: "Stopped", detail: `${outcome.digits} of 100` };
    }
}

export default function ChunkDetail(p: ChunkDetailProps): JSX.Element {
    const app = useAppState();
    const params = useParams();
    const clock = p.clock ?? systemClock;
    const feedback = p.feedback ?? createProfileFeedback(app.profile);

    const n = createMemo(() => Number(params.n));
    const range = createMemo(() => chunkRange(n()));
    const valid = () => Number.isInteger(n()) && n() >= 1;
    const setting = (): BreaksSetting | undefined => app.profile().layouts[String(n())];
    const layout = (): ChunkLayout => ({
        breaks: setting()?.breaks ?? DEFAULT_BREAKS,
        sections: setting()?.sections ?? [],
    });
    const digits = (): string | null => {
        const pi = app.pi();

        return pi === undefined || range().to > pi.length ? null : pi.slice(range().from, range().to);
    };

    const [draft, setDraft] = createSignal<string | null>(null);
    const [error, setError] = createSignal<string | null>(null);
    const [session, setSession] = createSignal<Session | null>(null);
    const [legendaryResult, setLegendaryResult] = createSignal<RunRecord | null>(null);
    /** The drill just finished and the range it covered, while its finish screen shows. */
    const [drillResult, setDrillResult] = createSignal<{ record: RunRecord; range: DigitRange } | null>(null);
    let lastDrill: { startDigit: number; endDigit: number; contextFrom: number | null } | null = null;
    const [lesson, setLesson] = createSignal<LessonSession | null>(null);
    const [lessonDone, setLessonDone] = createSignal<DigitRange | null>(null);
    const newChunk = () =>
        !app.chunks().has(n()) && !app.runs().some((run) => run.mode === "lesson" && run.chunkTarget === n());
    /** What the run on the finish screen did for the level. */
    const [gain, setGain] = createSignal<LevelGain>(levelGain(0, 0));

    const saveRun = (record: RunRecord): void => {
        setGain(levelGain(app.xp(), creditedDigits(record)));
        app.saveRun(record);
    };

    const isLegendary = (): boolean => app.legendary().has(n());
    // Mastery opens Legendary until the first pass; after that it stays open even if the groups change.
    const legendaryOpen = (): boolean =>
        isLegendary() || chunkPercent(app.chunks().get(n()) ?? newChunkDoc()) === 100;

    const text = (): string => {
        const chunkDigits = digits();

        return draft() ?? (chunkDigits === null ? "" : formatChunkLayout(chunkDigits, layout()));
    };

    const save = (): void => {
        const chunkDigits = digits();

        if (chunkDigits === null) {
            return;
        }

        try {
            const parsed = parseChunkLayout(text(), chunkDigits);

            setError(null);
            setDraft(null);
            app.updateProfile({
                layouts: { [String(n())]: updateBreaksSetting(setting(), parsed, Date.now()) },
            });
        } catch (caught) {
            if (!(caught instanceof LayoutError)) {
                throw caught;
            }

            setError(caught.message);
        }
    };

    const drill = (startDigit: number, endDigit: number, contextFrom: number | null = null): void => {
        const pi = app.pi();

        if (pi === undefined || !app.loaded()) {
            return;
        }

        const profile = app.profile();

        lastDrill = { startDigit, endDigit, contextFrom };

        const config = practiceRunConfig({
            mode: "learn",
            inputStyle: profile.inputStyle,
            startDigit,
            endDigit,
            chunkTarget: n(),
        });

        swapView("forward", () => {
            setDrillResult(null);
            setLessonDone(null);
            setSession({ ...profileSession(pi, profile, config), contextFrom });
        });
    };

    const legendary = (): void => {
        const pi = app.pi();

        if (pi === undefined || !app.loaded()) {
            return;
        }

        const profile = app.profile();
        const config = legendaryRunConfig({ chunk: n(), inputStyle: profile.inputStyle });

        swapView("forward", () => {
            setLegendaryResult(null);
            setSession({ ...profileSession(pi, profile, config), hintDelaySec: null });
        });
    };

    const startLesson = (pieces: DigitRange[]): void => {
        const pi = app.pi();

        if (pi === undefined || !app.loaded()) {
            return;
        }

        swapView("forward", () => setLesson({ pi, profile: app.profile(), pieces }));
    };

    const onFinished = (record: RunRecord): void => {
        saveRun(record);

        const drilled = lastDrill;

        swapView("fade", () => {
            setSession(null);

            if (record.mode === "legendary") {
                setLegendaryResult(record);
            } else if (drilled !== null) {
                setDrillResult({ record, range: { from: drilled.startDigit, to: drilled.endDigit } });
            }
        });
    };

    const sections = () => sectionsOf(n(), layout());
    // Clean passes in a row toward mastery, found by the group's place in the chunk.
    const passesOf = (group: DigitRange) =>
        cleanPasses(
            app.chunks().get(n()) ?? newChunkDoc(),
            groupsOf(n(), layout().breaks).findIndex((g) => g.from === group.from),
        );
    const groupsIn = (section: DigitRange) =>
        groupsOf(n(), layout().breaks).filter((g) => g.from >= section.from && g.to <= section.to);
    const grid = () => keypadGrid(app.profile().keypad, app.profile().zero);

    return (
        <Switch>
            <Match when={!valid()}>
                <p role="alert">There is no such chunk</p>
            </Match>
            <Match when={session()}>
                {(current) => (
                    <PracticeRun
                        session={current()}
                        clock={clock}
                        feedback={feedback}
                        onFinished={onFinished}
                        onAbandoned={() => swapView("back", () => setSession(null))}
                    />
                )}
            </Match>
            <Match when={lesson()}>
                {(current) => (
                    <LessonRun
                        session={current()}
                        clock={clock}
                        feedback={feedback}
                        onDone={(finished) => {
                            const record = lessonRecord(finished, {
                                chunk: n(),
                                localDay: app.today(),
                                inputStyle: app.profile().inputStyle,
                            });
                            saveRun(record);

                            swapView("fade", () => {
                                setLesson(null);
                                setLessonDone({ from: record.startDigit, to: record.endPos });
                            });
                        }}
                        onQuit={() => swapView("back", () => setLesson(null))}
                    />
                )}
            </Match>
            <Match when={lessonDone()}>
                {(practiced) => {
                    const groups = groupsOf(n(), layout().breaks).filter(
                        (group) => group.from >= practiced().from && group.to <= practiced().to,
                    );
                    const next =
                        groups.find((group) => passesOf(group).passes < passesOf(group).needed) ??
                        groups[0] ??
                        practiced();

                    return (
                        <Page title={`Chunk ${n()}`} back={{ href: "/chunks", label: "All chunks" }}>
                            <Reveal class={styles.outcome} stages={[COUNT_STAGE, LAST_STAGE]}>
                                <Stage at={0} class={styles.outcomePart}>
                                    <h2>Lesson complete</h2>
                                    <p class={styles.count}>Practiced digits {rangeLabel(practiced())}</p>
                                </Stage>
                                <Stage at={1} class={styles.outcomePart}>
                                    <StagedXpGain gain={gain()} at={1} feedback={feedback} />
                                    <button
                                        type="button"
                                        data-variant="primary"
                                        aria-label={`Drill digits ${rangeSpeech(next)}`}
                                        onClick={() => drill(next.from, next.to)}
                                    >
                                        Drill digits {rangeLabel(next)}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => swapView("back", () => setLessonDone(null))}
                                    >
                                        Continue
                                    </button>
                                </Stage>
                            </Reveal>
                        </Page>
                    );
                }}
            </Match>
            <Match when={drillResult()}>
                {(result) => (
                    // No reveal: a drill isn't graded, so its finish screen is ready the moment it appears.
                    <Page title={`Chunk ${n()}`} back={{ href: "/chunks", label: "All chunks" }}>
                        <div class={styles.outcome}>
                            <div class={styles.outcomePart}>
                                <h2>
                                    Digits {rangeLabel(result().range)}
                                    {result().record.endPos >= result().range.to ? " done" : ", stopped"}
                                </h2>
                                <p class={styles.count}>
                                    <span data-result="digits">{result().record.digits}</span> digits
                                </p>
                            </div>
                            <div class={styles.outcomePart}>
                                <p>
                                    <span data-result="accuracy">
                                        {Math.round(recordStats(result().record).accuracy * 100)}%
                                    </span>{" "}
                                    accuracy
                                </p>
                                <XpGain gain={gain()} start feedback={feedback} />
                                <button
                                    type="button"
                                    data-variant="primary"
                                    onClick={() => {
                                        const again = lastDrill;

                                        if (again !== null) {
                                            drill(again.startDigit, again.endDigit, again.contextFrom);
                                        }
                                    }}
                                >
                                    Again
                                </button>
                                <button
                                    type="button"
                                    onClick={() => swapView("back", () => setDrillResult(null))}
                                >
                                    Continue
                                </button>
                            </div>
                        </div>
                    </Page>
                )}
            </Match>
            <Match when={legendaryResult()}>
                {(record) => (
                    <Page title={`Chunk ${n()}`} back={{ href: "/chunks", label: "All chunks" }}>
                        <Reveal
                            class={styles.outcome}
                            passed={passed(record())}
                            stages={[
                                {
                                    ...COUNT_STAGE,
                                    onEnd: () =>
                                        passed(record()) ? feedback.fanfare() : feedback.lifeLost(),
                                },
                                LAST_STAGE,
                            ]}
                        >
                            <Stage at={0} class={styles.outcomePart}>
                                <p class={styles.count} data-result="digits">
                                    <CountUp value={record().digits} /> / {CHUNK_SIZE}
                                </p>
                            </Stage>
                            <Stage at={1} class={styles.outcomePart}>
                                <h2>{outcomeCopy(record()).title}</h2>
                                <p>{outcomeCopy(record()).detail}</p>
                                <StagedXpGain gain={gain()} at={1} feedback={feedback} />
                                <button type="button" data-variant="legend" onClick={legendary}>
                                    Try again
                                </button>
                                <button
                                    type="button"
                                    onClick={() => swapView("back", () => setLegendaryResult(null))}
                                >
                                    Back to chunk
                                </button>
                            </Stage>
                        </Reveal>
                    </Page>
                )}
            </Match>
            <Match when={true}>
                <Page title={`Chunk ${n()}`} back={{ href: "/chunks", label: "All chunks" }}>
                    <div class={styles.header}>
                        <p class={styles.range}>Digits {rangeLabel(range())}</p>
                        <Show when={isLegendary()}>
                            <span class={styles.legendary} data-legendary>
                                Legendary
                            </span>
                        </Show>
                        <Show
                            when={app.profile().frontier !== n()}
                            fallback={
                                <span class={styles.isFrontier}>
                                    <Icon name="flag" size={16} />
                                    Your frontier
                                </span>
                            }
                        >
                            <button
                                type="button"
                                class={styles.setFrontier}
                                onClick={() => app.updateProfile({ frontier: n() })}
                            >
                                <Icon name="flag" size={16} />
                                Set as frontier
                            </button>
                        </Show>
                    </div>
                    <Show when={app.pi() === undefined}>
                        <p>Loading pi...</p>
                    </Show>
                    <LoadStatus />
                    <div class={styles.drills}>
                        <button
                            type="button"
                            data-variant={newChunk() ? undefined : "primary"}
                            disabled={!app.loaded()}
                            onClick={() => drill(range().from, range().to)}
                        >
                            Whole chunk
                        </button>
                        <Show when={n() > 1}>
                            <button
                                type="button"
                                disabled={!app.loaded()}
                                onClick={() => {
                                    const start = Math.max(1, range().from - RUN_UP_DIGITS);

                                    drill(start, range().to, Math.max(1, start - RUN_UP_CONTEXT));
                                }}
                            >
                                Run-up
                            </button>
                        </Show>
                        <Show when={sections().length > 1}>
                            <button
                                type="button"
                                disabled={!app.loaded()}
                                onClick={() => startLesson(chunkLessonPieces(n(), layout()))}
                            >
                                Chunk lesson
                            </button>
                        </Show>
                        <Show when={legendaryOpen()}>
                            <button
                                type="button"
                                data-variant="legend"
                                disabled={!app.loaded()}
                                onClick={legendary}
                            >
                                Legendary
                            </button>
                        </Show>
                    </div>
                    <For each={sections()}>
                        {(section, index) => (
                            <section class={styles.section}>
                                <div class={styles.sectionHead}>
                                    <h2>Digits {rangeLabel(section)}</h2>
                                    <div class={styles.sectionActions}>
                                        <button
                                            type="button"
                                            class={styles.action}
                                            data-variant={newChunk() && index() === 0 ? "primary" : undefined}
                                            aria-label={`Lesson for digits ${rangeSpeech(section)}`}
                                            disabled={!app.loaded()}
                                            onClick={() =>
                                                startLesson(sectionLessonPieces(n(), layout(), index()))
                                            }
                                        >
                                            <Icon name="graduation-cap" size={16} />
                                            Lesson
                                        </button>
                                        <Show when={sections().length > 1}>
                                            <button
                                                type="button"
                                                class={styles.action}
                                                aria-label={`Drill section ${rangeSpeech(section)}`}
                                                disabled={!app.loaded()}
                                                onClick={() => drill(section.from, section.to)}
                                            >
                                                <Icon name="dumbbell" size={16} />
                                                Drill
                                            </button>
                                        </Show>
                                    </div>
                                </div>
                                <ul class={styles.groups}>
                                    <For each={groupsIn(section)}>
                                        {(group) => (
                                            <li>
                                                <button
                                                    type="button"
                                                    class={styles.group}
                                                    aria-label={`Drill group ${rangeSpeech(group)}, ${passesOf(group).passes} of ${passesOf(group).needed} clean passes`}
                                                    disabled={!app.loaded()}
                                                    onClick={() => drill(group.from, group.to)}
                                                >
                                                    <Show when={app.pi()}>
                                                        {(pi) => (
                                                            <PatternView
                                                                digits={pi().slice(group.from, group.to)}
                                                                grid={grid()}
                                                            />
                                                        )}
                                                    </Show>
                                                    <span class={styles.groupRange}>{rangeLabel(group)}</span>
                                                    <span
                                                        class={styles.passes}
                                                        data-passes
                                                        data-mastered={
                                                            passesOf(group).passes === passesOf(group).needed
                                                                ? ""
                                                                : undefined
                                                        }
                                                        aria-hidden="true"
                                                    >
                                                        {passesOf(group).passes} of {passesOf(group).needed}
                                                    </span>
                                                </button>
                                            </li>
                                        )}
                                    </For>
                                </ul>
                            </section>
                        )}
                    </For>
                    <label class={styles.layout}>
                        Layout (a space starts a group, a new line starts a section)
                        <textarea
                            rows={Math.ceil(CHUNK_SIZE / 10) + 2}
                            value={text()}
                            onInput={(event) => setDraft(event.currentTarget.value)}
                        />
                    </label>
                    <Show when={error()}>{(message) => <p role="alert">{message()}</p>}</Show>
                    <button type="button" class={styles.save} onClick={save}>
                        Save layout
                    </button>
                </Page>
            </Match>
        </Switch>
    );
}
