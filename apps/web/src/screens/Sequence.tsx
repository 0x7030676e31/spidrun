import {
    creditedDigits,
    type LevelGain,
    levelGain,
    makePrompts,
    mulberry32,
    type PiDigits,
    type RunRecord,
    type SequenceConfig,
    type SequenceResult,
    type SequenceSetupError,
    sequenceConfig,
    sequenceSetupError,
} from "@spidrun/core";
import { createSignal, For, type JSX, Match, Show, Switch } from "solid-js";

import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page, { TRAIN } from "../components/Page/Page";
import { createProfileFeedback, type Feedback } from "../lib/feedback";
import { swapView } from "../lib/transitions";
import { useAppState } from "../state/AppState";
import { type Clock, systemClock } from "../state/runController";
import styles from "./Sequence.module.scss";
import SequenceRun, { SequenceSummary } from "./SequenceRun";

const DEFAULT_TO = 100;

const ERROR_MESSAGES: Record<SequenceSetupError, string> = {
    outOfBounds: "Range must lie within the available digits, from the first to the last",
    badLength: "Lengths must be whole numbers from 1 to 50",
    badCount: "Prompt count must be a whole number from 1 to 50",
    rangeTooSmall: "Range too small for these lengths",
};

interface SequenceProps {
    clock?: Clock;
    feedback?: Feedback;
}

interface Field {
    name: string;
    label: string;
    value: () => string;
    set(value: string): void;
}

export default function Sequence(p: SequenceProps): JSX.Element {
    const app = useAppState();
    const clock = p.clock ?? systemClock;
    const feedback = p.feedback ?? createProfileFeedback(app.profile);

    const [from, setFrom] = createSignal("1");
    const [to, setTo] = createSignal(String(DEFAULT_TO));
    const [shownLen, setShownLen] = createSignal("5");
    const [answerLen, setAnswerLen] = createSignal("5");
    const [count, setCount] = createSignal("10");
    const [error, setError] = createSignal<SequenceSetupError | null>(null);
    const [run, setRun] = createSignal<{ pi: PiDigits; config: SequenceConfig } | null>(null);
    const [result, setResult] = createSignal<{ outcome: SequenceResult; gain: LevelGain } | null>(null);

    const fields: Field[] = [
        { name: "from", label: "From digit", value: from, set: setFrom },
        { name: "to", label: "To digit", value: to, set: setTo },
        { name: "shown", label: "Shown length", value: shownLen, set: setShownLen },
        { name: "answer", label: "Answer length", value: answerLen, set: setAnswerLen },
        { name: "count", label: "Prompts", value: count, set: setCount },
    ];

    const start = (): void => {
        const pi = app.pi();

        if (pi === undefined || !app.loaded()) {
            return;
        }

        const setup = {
            from: Number(from()),
            to: Number(to()),
            shownLen: Number(shownLen()),
            answerLen: Number(answerLen()),
            count: Number(count()),
        };
        const problem = sequenceSetupError(setup, pi.length);

        setError(problem);

        if (problem !== null) {
            return;
        }

        const rng = mulberry32(clock.now());

        const prompts = makePrompts(
            { from: setup.from, to: setup.to },
            setup.shownLen,
            setup.answerLen,
            setup.count,
            rng,
        );

        swapView("forward", () => {
            setResult(null);
            setRun({ pi, config: sequenceConfig(prompts, app.profile().inputStyle) });
        });
    };

    const onFinished = (record: RunRecord, outcome: SequenceResult): void => {
        const gain = levelGain(app.xp(), creditedDigits(record));

        app.saveRun(record);
        swapView("fade", () => {
            setResult({ outcome, gain });
            setRun(null);
        });
    };

    return (
        <Switch>
            <Match when={result()}>
                {(finished) => (
                    <SequenceSummary
                        result={finished().outcome}
                        gain={finished().gain}
                        challenge={false}
                        feedback={feedback}
                        onAgain={() => swapView("back", () => setResult(null))}
                    />
                )}
            </Match>
            <Match when={run()}>
                {(current) => (
                    <SequenceRun
                        pi={current().pi}
                        config={current().config}
                        mode="sequence"
                        clock={clock}
                        feedback={feedback}
                        onFinished={onFinished}
                        onAbandoned={() => swapView("back", () => setRun(null))}
                    />
                )}
            </Match>
            <Match when={true}>
                <Page title="Sequence" back={TRAIN}>
                    <form
                        class={styles.setup}
                        onSubmit={(event) => {
                            event.preventDefault();
                            start();
                        }}
                    >
                        <For each={fields}>
                            {(field) => (
                                <label>
                                    {field.label}
                                    <input
                                        type="number"
                                        name={field.name}
                                        value={field.value()}
                                        onInput={(event) => field.set(event.currentTarget.value)}
                                    />
                                </label>
                            )}
                        </For>
                        <Show when={error()}>{(code) => <p role="alert">{ERROR_MESSAGES[code()]}</p>}</Show>
                        <Show when={app.pi() === undefined}>
                            <p>Loading pi...</p>
                        </Show>
                        <LoadStatus />
                        <button type="submit" disabled={app.pi() === undefined || !app.loaded()}>
                            Start
                        </button>
                    </form>
                </Page>
            </Match>
        </Switch>
    );
}
