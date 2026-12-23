import { type Session, STEP_MS } from "@spidrun/core";
import { type Accessor, createEffect, createSignal, on, onCleanup } from "solid-js";

import { play } from "../../lib/timeline";

function endsStep(before: Session, now: Session): boolean {
    return (
        now.id === before.id &&
        now.lastKeyAt !== before.lastKeyAt &&
        !now.paused &&
        now.endedAt === null &&
        (now.step !== before.step || now.tries.length !== before.tries.length)
    );
}

/** The session to draw: a finished step stays for a moment, so its last digit is seen before the next step takes over. */
export function useHeld(session: Accessor<Session>): Accessor<Session> {
    const [view, setView] = createSignal(session());

    createEffect(
        on(
            session,
            (now, before) => {
                if (!before || !endsStep(before, now)) {
                    setView(now);
                    return;
                }

                setView({ ...before, pending: [], reached: before.to ?? before.reached });
                const timer = setTimeout(() => setView(session()), STEP_MS);
                onCleanup(() => clearTimeout(timer));
            },
            { defer: true },
        ),
    );

    return view;
}

/** The session to draw: when the same digits are asked for once more, the old ones go the way they came. */
export function useRewind(session: Accessor<Session>): Accessor<Session> {
    const [view, setView] = createSignal(session());

    createEffect(
        on(
            session,
            (now, before) => {
                if (!before || now.id === before.id || now.from !== before.from) {
                    setView(now);
                    return;
                }

                const typed = before.reached - now.from + 1;
                const length = 110 + Math.min(260, 6 * typed);
                const back = play(
                    length,
                    (ms) =>
                        setView({
                            ...now,
                            pending: [],
                            reached: before.reached - Math.round((typed * ms) / length),
                        }),
                    () => setView(session()),
                );
                onCleanup(back.stop);
            },
            { defer: true },
        ),
    );

    return view;
}
