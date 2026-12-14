import { STATS_METRICS, type StatsMetric, WIDGET_RANGES, type WidgetRange } from "@spidrun/core";
import { createSignal, For, type JSX, onCleanup, Show } from "solid-js";

import { onWidgetPlaced, type WidgetKind, Widgets, type WidgetsPlugin } from "../../lib/widgets";
import Modal from "../Modal/Modal";
import Select from "../Select/Select";
import styles from "./WidgetsSection.module.scss";

interface WidgetsSectionProps {
    plugin?: Pick<WidgetsPlugin, "requestPin">;
    /** Subscribes to widgets the launcher placed; returns the unsubscribe. */
    onPlaced?: (listener: (kind: WidgetKind) => void) => () => void;
}

interface WidgetInfo {
    kind: WidgetKind;
    name: string;
    about: string;
}

const WIDGET_LIST: readonly WidgetInfo[] = [
    { kind: "streak", name: "Streak", about: "Your streak, and whether today is done" },
    { kind: "today", name: "Today", about: "Today's best run against your target" },
    { kind: "history", name: "History graph", about: "One measure over 7 to 60 days" },
    { kind: "calendar", name: "Calendar", about: "This month's days and streaks" },
    { kind: "level", name: "Level", about: "Your level and the XP earned today" },
];

const MEASURE_NAMES: Record<StatsMetric, string> = {
    best: "Best run",
    digits: "Digits typed",
    pace: "Pace",
    accuracy: "Accuracy",
};

const RANGE_NAMES = Object.fromEntries(WIDGET_RANGES.map((range) => [range, `${range} days`])) as Record<
    WidgetRange,
    string
>;

/** How long "Added to your home screen" stays up. */
const ADDED_NOTE_MS = 4000;

/** Profile's list of home-screen widgets, each added through the launcher's pin sheet. Native only. */
export default function WidgetsSection(p: WidgetsSectionProps): JSX.Element {
    const plugin = (): Pick<WidgetsPlugin, "requestPin"> => p.plugin ?? Widgets;
    const [manual, setManual] = createSignal<ReadonlySet<WidgetKind>>(new Set());
    const [added, setAdded] = createSignal<WidgetKind | null>(null);
    const [asking, setAsking] = createSignal(false);
    const [measure, setMeasure] = createSignal<StatsMetric>("best");
    const [range, setRange] = createSignal<WidgetRange>(30);
    let section: HTMLElement | undefined;
    let noteTimer: ReturnType<typeof setTimeout> | undefined;

    // Only the launcher knows whether the person confirmed, so the note waits for its word.
    const stopListening = (p.onPlaced ?? onWidgetPlaced)((kind) => {
        clearTimeout(noteTimer);
        setAdded(kind);
        noteTimer = setTimeout(() => setAdded(null), ADDED_NOTE_MS);
    });

    onCleanup(() => {
        stopListening();
        clearTimeout(noteTimer);
    });

    const pin = async (options: Parameters<WidgetsPlugin["requestPin"]>[0]): Promise<void> => {
        let supported: boolean;

        try {
            supported = (await plugin().requestPin(options)).supported;
        } catch {
            supported = false;
        }

        if (!supported) {
            setManual((current) => new Set([...current, options.kind]));
        }
    };

    const add = (kind: WidgetKind): void => {
        if (kind === "history") {
            setAsking(true);
        } else {
            void pin({ kind });
        }
    };

    return (
        <section class={styles.widgets} ref={section}>
            <h2>Widgets</h2>
            <ul class={styles.list}>
                <For each={WIDGET_LIST}>
                    {(widget) => (
                        <li class={styles.row}>
                            <img class={styles.preview} src={`/widgets/${widget.kind}.png`} alt="" />
                            <div class={styles.text}>
                                <h3>{widget.name}</h3>
                                <p>{widget.about}</p>
                                <Show when={added() === widget.kind}>
                                    <p class={styles.note}>Added to your home screen</p>
                                </Show>
                            </div>
                            <Show
                                when={!manual().has(widget.kind)}
                                fallback={
                                    <p class={styles.manual}>
                                        Long-press your home screen, then pick Widgets
                                    </p>
                                }
                            >
                                <button
                                    type="button"
                                    class={styles.add}
                                    aria-label={`Add ${widget.name}`}
                                    onClick={() => add(widget.kind)}
                                >
                                    Add
                                </button>
                            </Show>
                        </li>
                    )}
                </For>
            </ul>

            <Modal
                title="History graph"
                open={asking()}
                onClose={() => setAsking(false)}
                fallbackFocus={() => section?.querySelector("button")}
            >
                <form
                    class={styles.sheet}
                    onSubmit={(event) => {
                        event.preventDefault();
                        setAsking(false);
                        void pin({ kind: "history", measure: measure(), range: range() });
                    }}
                >
                    <Select
                        label="Measure"
                        value={measure()}
                        options={STATS_METRICS}
                        names={MEASURE_NAMES}
                        onChange={setMeasure}
                    />
                    <Select
                        label="Range"
                        value={range()}
                        options={WIDGET_RANGES}
                        names={RANGE_NAMES}
                        onChange={setRange}
                    />
                    <div class={styles.actions}>
                        <button type="submit" class={styles.confirm}>
                            Add
                        </button>
                        <button type="button" onClick={() => setAsking(false)}>
                            Cancel
                        </button>
                    </div>
                </form>
            </Modal>
        </section>
    );
}
