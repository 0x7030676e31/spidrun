import { covers, cursorOf, type Session, type Span } from "@spidrun/core";
import { type Accessor, batch, createEffect, createSignal, on } from "solid-js";

interface Peeking {
    /** The group on show, until typing goes on. */
    group: Accessor<Span | null>;
    /** Goes up with every Peek, also at the same group. */
    times: Accessor<number>;
    peek: () => void;
}

export function usePeek(props: { session: Session; onPeek: () => void }): Peeking {
    const [group, setGroup] = createSignal<Span | null>(null);
    const [times, setTimes] = createSignal(0);

    createEffect(
        on(
            () => [cursorOf(props.session), props.session.step, props.session.tries.length].join(),
            () => setGroup(null),
            { defer: true },
        ),
    );

    return {
        group,
        times,
        peek() {
            props.onPeek();

            const at = Math.min(cursorOf(props.session), props.session.to ?? Number.POSITIVE_INFINITY);
            const shown = props.session.aided.find((span) => covers(span, [at, at]));

            if (shown) {
                batch(() => {
                    setGroup(shown);
                    setTimes((n) => n + 1);
                });
            }
        },
    };
}
