import { type BadgeChange, badgeChange } from "@spidrun/core";
import { type Accessor, createEffect, createSignal, on, onCleanup } from "solid-js";

import type { AppState } from "../../state/AppState";

interface BadgeUp {
    level: number;
    change: BadgeChange;
}

/** Celebrate a live advance on the same loaded account, never the first snapshot or an account switch. */
export function createBadgeUp(app: Pick<AppState, "loaded" | "user" | "level">): Accessor<BadgeUp | null> {
    const [badge, setBadge] = createSignal<BadgeUp | null>(null);
    let timer: number | undefined;

    function clear(): void {
        window.clearTimeout(timer);
        setBadge(null);
    }

    createEffect(
        on(
            () => ({ loaded: app.loaded(), uid: app.user()?.uid, level: app.level().level }),
            (next, previous) => {
                if (!next.loaded || !previous?.loaded || next.uid !== previous.uid) {
                    clear();
                    return;
                }

                const change = badgeChange(previous.level, next.level);

                if (change !== null) {
                    clear();
                    setBadge({ level: next.level, change });
                    timer = window.setTimeout(clear, 1120);
                }
            },
        ),
    );
    onCleanup(() => window.clearTimeout(timer));

    return badge;
}
