import { holds, type KeyEffect, type Session } from "@spidrun/core";
import { type Accessor, createSignal, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { whenChanged } from "../../lib/whenChanged";
import { onKey } from "../../ui/onKey";

/** The two keys Runway adds. */
export type Tool = "back" | "check";

export interface Typing {
    /** The wrong key just pressed, until the next one that counts. */
    wrong: Accessor<number | null>;
    /** The key held on a real keyboard. */
    down: Accessor<number | Tool | null>;
    /** The question before leaving is up. */
    asking: Accessor<boolean>;
    type: (digit: number) => void;
    /** Only in Runway. */
    use: ((tool: Tool) => void) | undefined;
    /** Puts the wrong key away, or the digit a check found. */
    forget: () => void;
    leave: () => void;
    stay: () => void;
}

interface TypingProps {
    session: Session;
    onDigit: (digit: number) => KeyEffect;
    onCheck: () => KeyEffect;
    onTakeBack: () => void;
    onEnd: () => void;
}

/** What every typing screen shares: its keys, on the screen and on a keyboard, and the way out. */
export function useTyping(props: TypingProps): Typing {
    const [wrong, setWrong] = createSignal<number | null>(null);
    const [down, setDown] = createSignal<number | Tool | null>(null);
    const [asking, setAsking] = createSignal(false);
    /** How many slips there were when the last one was put away. */
    const [away, setAway] = createSignal(0);

    whenChanged(
        () => `${props.session.id} ${props.session.step}`,
        () => {
            setWrong(null);
            setAway(0);
        },
    );

    const isRunway = () => props.session.input === "runway";
    const flagged = () => (props.session.slips.length > away() ? flaggedIn(props.session) : null);

    const type = (digit: number): void => {
        const effect = props.onDigit(digit);

        if (effect === "right" || effect === "wrong") {
            setWrong(effect === "wrong" ? digit : null);
        }

        if (effect === "right" || effect === "held") {
            feedback("key");
        } else if (effect === "wrong") {
            feedback("wrong");
        }
    };

    const use = (tool: Tool): void => {
        if (!holds(props.session)) {
            return;
        }

        if (tool === "back") {
            props.onTakeBack();
            feedback("key");
        } else {
            feedback(props.onCheck() === "wrong" ? "wrong" : "key");
        }
    };

    const leave = (): void => {
        if (props.session.startedAt === null) {
            props.onEnd();
        } else if (props.session.endedAt === null) {
            setAsking(true);
        }
    };

    onKey((event) => {
        if (asking() || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        if (event.key === "Escape" && props.session.endedAt === null) {
            event.preventDefault();
            leave();
        } else if (/^\d$/.test(event.key) && !event.repeat) {
            event.preventDefault();
            setDown(Number(event.key));
            type(Number(event.key));
        } else if (holds(props.session) && event.key === "Backspace") {
            event.preventDefault();
            setDown("back");
            use("back");
        } else if (holds(props.session) && event.key === "Enter" && !event.repeat && !isOnButton(event)) {
            event.preventDefault();
            setDown("check");
            use("check");
        }
    });

    onMount(() => {
        const lift = (): void => {
            setDown(null);
        };

        window.addEventListener("keyup", lift);
        onCleanup(() => window.removeEventListener("keyup", lift));
    });

    return {
        wrong: () => (holds(props.session) ? flagged() : wrong()),
        down,
        asking,
        type,
        get use() {
            return isRunway() ? use : undefined;
        },
        forget() {
            setWrong(null);
            setAway(props.session.slips.length);
        },
        leave,
        stay: () => setAsking(false),
    };
}

const flaggedIn = ({ flagged, pending }: Session): number | null =>
    flagged ? (pending[0]?.digit ?? null) : null;

/** Enter presses the button it is on. */
const isOnButton = ({ target }: Event): boolean =>
    target instanceof Element && target.closest("button") !== null;
