import type { Mode } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { KeyboardOver } from "../profile/Keyboard";

interface Words {
    title: string;
    text: string;
    leave: string;
}

const RUN: Words = { title: "End this run?", text: "It counts up to here.", leave: "End run" };
const PRACTICE: Words = {
    title: "Leave practice?",
    text: "You keep the XP for what you typed.",
    leave: "Leave",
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
    },
};

export function LeaveSheet(props: { mode: Mode; open: boolean; onStay: () => void; onLeave: () => void }) {
    const words = () => WORDS[props.mode];
    const [keyboard, setKeyboard] = createSignal(false);

    return (
        <Show
            when={!keyboard()}
            fallback={
                <KeyboardOver
                    onBack={() => {
                        setKeyboard(false);
                        props.onStay();
                    }}
                />
            }
        >
            <Sheet open={props.open} title={words().title} onClose={props.onStay}>
                <p>{words().text}</p>
                <Button kind="main" onClick={() => props.onStay()}>
                    Keep going
                </Button>
                <Button
                    kind="quiet"
                    onClick={() => {
                        props.onStay();
                        props.onLeave();
                    }}
                >
                    {words().leave}
                </Button>
                {/* No Mercy's time runs out before anything could be picked. */}
                <Show when={props.mode !== "mercy"}>
                    <Button kind="quiet" onClick={() => setKeyboard(true)}>
                        Keyboard settings
                    </Button>
                </Show>
            </Sheet>
        </Show>
    );
}
