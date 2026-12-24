import { CHUNK, chunkOf, type Mode } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import { count } from "../../lib/format";
import { input } from "../../lib/settings";
import { Button } from "../../ui/Button";
import { KeysIcon, NextIcon } from "../../ui/icons";
import { Sheet } from "../../ui/Sheet";
import { Tile } from "../../ui/Tile";
import { INPUT_NAMES, KeyboardOver } from "../profile/Keyboard";
import rows from "../profile/Rows.module.scss";
import styles from "./LeaveSheet.module.scss";

interface Words {
    title: string;
    text: string;
    leave: string;
    /** Every digit counts, also when it ends here. */
    each?: true;
}

const RUN: Words = { title: "End this run?", text: "It counts up to here.", leave: "End run", each: true };
const PRACTICE: Words = {
    title: "Leave practice?",
    text: "You keep the XP for what you typed.",
    leave: "Leave",
    each: true,
};

const WORDS: Record<Mode, Words> = {
    ranked: RUN,
    mercy: RUN,
    practice: PRACTICE,
    review: PRACTICE,
    sequence: PRACTICE,
    learn: { title: "Leave this lesson?", text: "Every stage you finished is saved.", leave: "Leave" },
    pass: {
        title: "Leave the perfect pass?",
        text: "Your sections stay done, and you keep the XP for what you typed.",
        leave: "Leave",
        each: true,
    },
    checkpoint: {
        title: "Leave the checkpoint?",
        text: "You'll start from the first line next time.",
        leave: "Leave",
    },
    place: {
        title: "Stop here?",
        text: "Every hundred you finished counts as learned.",
        leave: "That's all I know",
        each: true,
    },
};

/** With this few digits left of a chunk it is worth going on for. */
const NEARLY = 30;

export function LeaveSheet(props: {
    mode: Mode;
    open: boolean;
    unchecked: boolean;
    reached: number;
    onStay: () => void;
    onLeave: () => void;
}) {
    const words = () => WORDS[props.mode];
    const left = () => CHUNK - (props.reached % CHUNK);
    const [keyboard, setKeyboard] = createSignal(false);

    return (
        <Show
            when={!keyboard()}
            fallback={
                <KeyboardOver
                    hint="A new input starts with your next run."
                    onBack={() => {
                        setKeyboard(false);
                        props.onStay();
                    }}
                />
            }
        >
            <Sheet open={props.open} title={words().title} onClose={props.onStay}>
                <p>
                    {words().text}
                    <Show when={props.unchecked && words().each}> What you haven't checked doesn't.</Show>
                    <Show when={props.mode === "place" && left() <= NEARLY}>
                        {` ${count(left())} more and chunk ${count(chunkOf(props.reached + 1))} counts.`}
                    </Show>
                </p>
                {/* No Mercy's time runs out before anything could be picked. */}
                <Show when={props.mode !== "mercy"}>
                    <div class={`${rows.rows} ${styles.keyboard}`}>
                        <button type="button" onClick={() => setKeyboard(true)}>
                            <Tile color="#1cb0f6">
                                <KeysIcon />
                            </Tile>
                            <span class={rows.two}>
                                <b>Keyboard</b>
                                <small>{INPUT_NAMES[input()]}</small>
                            </span>
                            <NextIcon />
                        </button>
                    </div>
                </Show>
                <div class={styles.choice}>
                    <Button
                        kind="second"
                        onClick={() => {
                            props.onStay();
                            props.onLeave();
                        }}
                    >
                        {words().leave}
                    </Button>
                    {/* Enter stays. */}
                    <Button kind="main" autofocus onClick={() => props.onStay()}>
                        Keep going
                    </Button>
                </div>
            </Sheet>
        </Show>
    );
}
