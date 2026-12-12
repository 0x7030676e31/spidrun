import { useParams } from "@solidjs/router";
import {
    type BreaksSetting,
    CHUNK_SIZE,
    type ChunkLayout,
    chunkRange,
    DEFAULT_BREAKS,
    type DigitRange,
    formatChunkLayout,
    groupsOf,
    keypadGrid,
    LayoutError,
    parseChunkLayout,
    practiceRunConfig,
    type RunRecord,
    sectionsOf,
    updateBreaksSetting,
} from "@spidrun/core";
import { createMemo, createSignal, For, type JSX, Match, Show, Switch } from "solid-js";

import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page from "../components/Page/Page";
import PatternView from "../components/PatternView/PatternView";
import { createWebFeedback, type Feedback } from "../lib/feedback";
import { useAppState } from "../state/AppState";
import { type Clock, systemClock } from "../state/runController";
import styles from "./ChunkDetail.module.scss";
import PracticeRun, { profileSession, type Session } from "./PracticeRun";

const RUN_UP_DIGITS = 20;

interface ChunkDetailProps {
    clock?: Clock;
    feedback?: Feedback;
}

const rangeLabel = (range: DigitRange): string => `${range.from}-${range.to}`;

export default function ChunkDetail(p: ChunkDetailProps): JSX.Element {
    const app = useAppState();
    const params = useParams();
    const clock = p.clock ?? systemClock;
    const feedback =
        p.feedback ??
        createWebFeedback({ sound: () => app.profile().sound, haptics: () => app.profile().haptics });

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

    const drill = (startDigit: number, endDigit: number): void => {
        const pi = app.pi();

        if (pi === undefined || !app.loaded()) {
            return;
        }

        const profile = app.profile();

        setSession(
            profileSession(
                pi,
                profile,
                practiceRunConfig({
                    mode: "learn",
                    inputStyle: profile.inputStyle,
                    startDigit,
                    endDigit,
                    chunkTarget: n(),
                }),
            ),
        );
    };

    const onFinished = (record: RunRecord): void => {
        app.saveRun(record);
        setSession(null);
    };

    const sections = () => sectionsOf(n(), layout());
    const groupsIn = (section: DigitRange) =>
        groupsOf(n(), layout().breaks).filter((g) => g.from >= section.from && g.to <= section.to);
    const grid = () => keypadGrid(app.profile().keypad);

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
                        onAbandoned={() => setSession(null)}
                    />
                )}
            </Match>
            <Match when={true}>
                <Page title={`Chunk ${n()}`} back={{ href: "/chunks", label: "All chunks" }}>
                    <div class={styles.header}>
                        <p class={styles.range}>Digits {rangeLabel(range())}</p>
                        <Show
                            when={app.profile().frontier !== n()}
                            fallback={<span class={styles.isFrontier}>Your frontier</span>}
                        >
                            <button
                                type="button"
                                class={styles.setFrontier}
                                onClick={() => app.updateProfile({ frontier: n() })}
                            >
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
                            data-variant="primary"
                            disabled={!app.loaded()}
                            onClick={() => drill(range().from, range().to)}
                        >
                            Whole chunk
                        </button>
                        <button
                            type="button"
                            disabled={!app.loaded()}
                            onClick={() => drill(Math.max(1, range().from - RUN_UP_DIGITS), range().to)}
                        >
                            Run-up
                        </button>
                    </div>
                    <For each={sections()}>
                        {(section) => (
                            <section class={styles.section}>
                                <h2>
                                    Digits {rangeLabel(section)}
                                    <Show when={sections().length > 1}>
                                        <button
                                            type="button"
                                            class={styles.small}
                                            aria-label={`Drill section ${rangeLabel(section)}`}
                                            disabled={!app.loaded()}
                                            onClick={() => drill(section.from, section.to)}
                                        >
                                            Drill section
                                        </button>
                                    </Show>
                                </h2>
                                <ul class={styles.groups}>
                                    <For each={groupsIn(section)}>
                                        {(group) => (
                                            <li>
                                                <Show when={app.pi()}>
                                                    {(pi) => (
                                                        <PatternView
                                                            digits={pi().slice(group.from, group.to)}
                                                            grid={grid()}
                                                        />
                                                    )}
                                                </Show>
                                                <button
                                                    type="button"
                                                    class={styles.small}
                                                    aria-label={`Drill group ${rangeLabel(group)}`}
                                                    disabled={!app.loaded()}
                                                    onClick={() => drill(group.from, group.to)}
                                                >
                                                    {rangeLabel(group)}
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
