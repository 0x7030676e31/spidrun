import type { KeyEffect, Session } from "@spidrun/core";
import { type Accessor, createEffect, createSignal, on, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { onKey } from "../../ui/onKey";

export interface Typing {
    /** The wrong key just pressed, until the next one that counts. */
    wrong: Accessor<number | null>;
    /** The key held on a real keyboard. */
    down: Accessor<number | null>;
    /** The question before leaving is up. */
    asking: Accessor<boolean>;
    type: (digit: number) => void;
    leave: () => void;
    stay: () => void;
}

interface TypingProps {
    session: Session;
    onDigit: (digit: number) => KeyEffect;
    onEnd: () => void;
}

/** What every typing screen shares: its keys, on the screen and on a keyboard, and the way out. */
export function useTyping(props: TypingProps): Typing {
    const [wrong, setWrong] = createSignal<number | null>(null);
    const [down, setDown] = createSignal<number | null>(null);
    const [asking, setAsking] = createSignal(false);

    createEffect(
        on(
            () => props.session.id,
            () => setWrong(null),
            { defer: true },
        ),
    );

    const type = (digit: number): void => {
        const effect = props.onDigit(digit);

        if (effect === "right" || effect === "wrong") {
            setWrong(effect === "wrong" ? digit : null);
        }

        if (effect === "right") {
            feedback("key");
        } else if (effect === "wrong") {
            feedback("wrong");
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
        }
    });

    onMount(() => {
        const lift = (): void => {
            setDown(null);
        };

        window.addEventListener("keyup", lift);
        onCleanup(() => window.removeEventListener("keyup", lift));
    });

    return { wrong, down, asking, type, leave, stay: () => setAsking(false) };
}
