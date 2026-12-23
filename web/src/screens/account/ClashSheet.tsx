import { type PiDigits, type Plan, type Plans, planFor, planText } from "@spidrun/core";
import { For, Show } from "solid-js";

import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { Sheet } from "../../ui/Sheet";
import styles from "./ClashSheet.module.scss";

interface ClashSheetProps {
    /** The chunk whose groups were changed on two devices, while it is being asked about. */
    chunk: number | null;
    plans: Plans;
    clashes: Plans;
    pi: PiDigits;
    onPick: (chunk: number, plan: Plan) => void;
    onClose: () => void;
}

/** Asked before a chunk opens: which of two devices' groups to keep. */
export function ClashSheet(props: ClashSheetProps) {
    const held = linger(() => props.chunk, 170);

    const choices = (chunk: number) => [
        { name: "This device", plan: planFor(props.plans, chunk) },
        { name: "Your other device", plan: planFor(props.clashes, chunk) },
    ];

    return (
        <Sheet
            open={props.chunk !== null}
            cross
            title={`Which groups for chunk ${count(held.shown() ?? 1)}?`}
            onClose={props.onClose}
        >
            <p>You changed them on two devices.</p>
            <Show when={held.shown()}>
                {(chunk) => (
                    <div class={styles.choices}>
                        <For each={choices(chunk())}>
                            {({ name, plan }) => (
                                <button type="button" onClick={() => props.onPick(chunk(), plan)}>
                                    <b>{name}</b>
                                    <For each={planText(plan, chunk(), props.pi).split("\n")}>
                                        {(line) => <span>{line}</span>}
                                    </For>
                                </button>
                            )}
                        </For>
                    </div>
                )}
            </Show>
        </Sheet>
    );
}
