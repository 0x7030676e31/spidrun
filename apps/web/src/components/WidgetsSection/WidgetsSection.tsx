import { STATS_METRICS, type StatsMetric, WIDGET_RANGES, type WidgetRange } from "@spidrun/core";
import { createSignal, For, type JSX, Show } from "solid-js";

import { type WidgetKind, Widgets, type WidgetsPlugin } from "../../lib/widgets";
import Modal from "../Modal/Modal";
import Select from "../Select/Select";
import styles from "./WidgetsSection.module.scss";

interface WidgetsSectionProps {
    plugin?: Pick<WidgetsPlugin, "requestPin">;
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

type Outcome = "added" | "manual";

/** Profile's list of home-screen widgets, each added through the launcher's pin sheet. Native only. */
export default function WidgetsSection(p: WidgetsSectionProps): JSX.Element {
    const plugin = (): Pick<WidgetsPlugin, "requestPin"> => p.plugin ?? Widgets;
    const [outcomes, setOutcomes] = createSignal<Partial<Record<WidgetKind, Outcome>>>({});
    const [asking, setAsking] = createSignal(false);
    const [measure, setMeasure] = createSignal<StatsMetric>("best");
    const [range, setRange] = createSignal<WidgetRange>(30);
    let section: HTMLElement | undefined;

    const pin = async (options: Parameters<WidgetsPlugin["requestPin"]>[0]): Promise<void> => {
        let outcome: Outcome;

        try {
            outcome = (await plugin().requestPin(options)).supported ? "added" : "manual";
        } catch {
            outcome = "manual";
        }

        setOutcomes((current) => ({ ...current, [options.kind]: outcome }));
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
                                <Show when={outcomes()[widget.kind] === "added"}>
                                    <p class={styles.note}>Added to your home screen</p>
                                </Show>
                            </div>
                            <Show
                                when={outcomes()[widget.kind] !== "manual"}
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
