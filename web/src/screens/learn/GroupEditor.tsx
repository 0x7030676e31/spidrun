import {
    type PiDigits,
    type Plan,
    type PlanProblem,
    type Plans,
    planFor,
    planText,
    readPlan,
} from "@spidrun/core";
import { createMemo, createSignal, For, onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import styles from "./GroupEditor.module.scss";

interface GroupEditorProps {
    /** The chunk being changed, or null while the editor is closed. */
    chunk: number | null;
    plans: Plans;
    pi: PiDigits;
    onSave: (chunk: number, plan: Plan) => Promise<void>;
    onClose: () => void;
}

function problemText(problem: PlanProblem): string {
    switch (problem.problem) {
        case "character":
            return `"${problem.character}" isn't a digit.`;
        case "digit":
            return `Digit ${count(problem.position)} should be ${problem.expected}.`;
        case "missing":
            return problem.digits === 1 ? "One digit is missing." : `${problem.digits} digits are missing.`;
        case "extra":
            return "That's more than 100 digits.";
    }
}

const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? "" : "s"}`;

/** The chunk's digits as text: a space starts a group and a new line starts a section. */
export function GroupEditor(props: GroupEditorProps) {
    // The sheet slides away with the chunk it was about.
    const chunk = createMemo((last: number) => props.chunk ?? last, 1);
    let ask = props.onClose;

    return (
        <Sheet open={props.chunk !== null} title={`Groups for chunk ${count(chunk())}`} onClose={() => ask()}>
            <Editor
                {...props}
                chunk={chunk()}
                onAsk={(leave) => {
                    ask = leave;
                }}
            />
        </Sheet>
    );
}

function Editor(
    props: Omit<GroupEditorProps, "chunk"> & { chunk: number; onAsk: (leave: () => void) => void },
) {
    let area!: HTMLTextAreaElement;
    const { chunk } = props;
    const before = planText(planFor(props.plans, chunk), chunk, props.pi);
    const [text, setText] = createSignal(before);
    const [leaving, setLeaving] = createSignal(false);
    const [failed, setFailed] = createSignal(false);
    const read = createMemo(() => readPlan(text(), chunk, props.pi));

    const problem = (): PlanProblem | null => {
        const result = read();

        return "problem" in result ? result : null;
    };

    const state = (): string => {
        const result = read();

        if (failed()) {
            return "This device couldn't save it. It may be out of space.";
        }

        return "problem" in result
            ? problemText(result)
            : `${plural(result.plan.length, "section")}, ${plural(result.plan.flat().length, "group")}`;
    };

    /** The lines with their section's number; an empty line has none. */
    const lines = createMemo(() => {
        let section = 0;

        return text()
            .split("\n")
            .map((line) => ({ line, section: line.trim() === "" ? null : ++section }));
    });

    const leave = (): void => {
        if (leaving()) {
            setLeaving(false);
        } else if (text() === before) {
            props.onClose();
        } else {
            setLeaving(true);
        }
    };

    const save = async (): Promise<void> => {
        const result = read();

        if ("problem" in result) {
            area.focus();
            area.setSelectionRange(result.at, result.at + 1);
            return;
        }

        try {
            if (text() !== before) {
                await props.onSave(chunk, result.plan);
            }

            props.onClose();
        } catch (error) {
            console.warn("could not save the groups", error);
            setFailed(true);
        }
    };

    onMount(() => props.onAsk(leave));

    return (
        <>
            <div class={styles.editor} data-off={leaving() || undefined} inert={leaving()}>
                <p>A space starts a new group. Enter starts a new section.</p>
                <div class={styles.paper}>
                    <div class={styles.under} aria-hidden="true">
                        <For each={lines()}>
                            {({ line, section }) => (
                                <div
                                    data-section={section ?? undefined}
                                    data-odd={(section ?? 0) % 2 || undefined}
                                >
                                    {line}
                                </div>
                            )}
                        </For>
                    </div>
                    <textarea
                        ref={area}
                        aria-label="Groups"
                        aria-invalid={problem() !== null}
                        inputmode="text"
                        spellcheck={false}
                        autocomplete="off"
                        autocapitalize="off"
                        autocorrect="off"
                        value={before}
                        onInput={(event) => {
                            setFailed(false);
                            setText(event.currentTarget.value);
                        }}
                    />
                </div>
                <p
                    class={styles.state}
                    data-bad={problem() !== null || failed() || undefined}
                    aria-live="polite"
                >
                    {state()}
                </p>
                <Button kind="main" onClick={save}>
                    Save
                </Button>
                <Button kind="quiet" onClick={leave}>
                    Cancel
                </Button>
            </div>
            <Show when={leaving()}>
                <div
                    class={styles.discard}
                    role="alert"
                    ref={(el) =>
                        onMount(() => {
                            el.scrollIntoView({ block: "end" });
                            comeIn(el, 0, undefined, 240);
                        })
                    }
                >
                    <h3>Discard your changes?</h3>
                    <p>The groups stay as they were.</p>
                    <Button kind="main" onClick={() => setLeaving(false)}>
                        Keep editing
                    </Button>
                    <Button kind="quiet" onClick={() => props.onClose()}>
                        Discard
                    </Button>
                </div>
            </Show>
        </>
    );
}
