import type { Stop } from "@spidrun/core";
import { For, Show } from "solid-js";

import { cut, draw, through } from "../../lib/bends";
import { count } from "../../lib/format";
import { Flag } from "../../ui/Flag";
import { Rho } from "../../ui/Rho";
import type { RhoMood } from "../../ui/rhoArt";
import { climbOf } from "./climb";
import styles from "./Strip.module.scss";

/** In the units of the drawing, which is as wide as its row. */
const [WIDTH, HEIGHT] = [340, 84];
const [EDGE, HIGH, LOW] = [37, 50, 68];
/** The most stops there is room for, the goal with them. */
const MOST = 4;

interface StripProps {
    stops: readonly Stop[];
    goal: number;
    /** Goals reached before this one. */
    reached: readonly number[];
    learned: number;
    mood: RhoMood;
}

/** The part of the road where the player is, lying down: the last stop, the next ones, and the goal at its end. */
export function Strip(props: StripProps) {
    const best = () => props.stops.at(-1)?.at ?? 0;

    const road = () => {
        const { stations, goalAt, posOf } = climbOf(props);
        const pos = posOf(best());
        const isReached = pos >= goalAt;
        const first = Math.max(0, Math.min(Math.floor(pos), stations.length - (isReached ? MOST - 1 : MOST)));
        const shown = stations.slice(first, first + MOST);
        const goal = stations[goalAt];

        // Whatever is between them and the goal is dotted.
        const isCut = goal !== undefined && goalAt >= first + MOST;
        const marks = isCut ? [...shown.slice(0, -1), goal] : shown;
        // After a reached goal the road goes on.
        const many = marks.length + (isReached ? 1 : 0);
        const points = Array.from(
            { length: many },
            (_, i) => [EDGE + ((WIDTH - 2 * EDGE) * i) / Math.max(1, many - 1), i % 2 ? HIGH : LOW] as const,
        );
        const bends = through(points);
        const isDotted = isCut || isReached;
        const wayTo = (to: number): string => {
            const last = bends[Math.floor(to)];

            return draw([...bends.slice(0, Math.floor(to)), ...(last ? [cut(last, to % 1)] : [])]);
        };
        const here = pos - first;
        const bend = bends[Math.floor(here)];
        const [x, y] = (bend && cut(bend, here % 1)[3]) ?? points.at(-1) ?? [0, 0];
        const known = Math.min(
            posOf(Math.min(props.learned, props.goal)) - first,
            isDotted ? many - 2 : many - 1,
        );

        return {
            marks: marks.map(({ at, flag }, i) => ({
                at,
                flag,
                x: points[i]?.[0] ?? 0,
                y: points[i]?.[1] ?? 0,
            })),
            base: draw(isDotted ? bends.slice(0, -1) : bends),
            open: draw(isDotted ? bends.slice(-1) : []),
            known: known > here ? wayTo(known) : "",
            walked: wayTo(here),
            here: { x, y },
        };
    };

    const across = (x: number): string => `${(100 * x) / WIDTH}%`;
    const down = (y: number): string => `${(100 * y) / HEIGHT}%`;

    return (
        <div class={styles.strip} aria-hidden="true">
            <div class={styles.road}>
                <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
                    <path class={styles.open} d={road().open} />
                    <path d={road().base} />
                    <path class={styles.known} d={road().known} />
                    <path class={styles.walked} d={road().walked} />
                    <For each={road().marks}>
                        {({ at, x, y }) => (
                            <circle
                                cx={x}
                                cy={y}
                                r="9"
                                data-passed={at <= best() || undefined}
                                data-known={at <= props.learned || undefined}
                            />
                        )}
                    </For>
                </svg>
                <For each={road().marks}>
                    {({ flag, x, y }) => (
                        <Show when={flag}>
                            <span
                                class={styles.flag}
                                data-old={flag === "old" || undefined}
                                style={{ left: across(x), top: down(y) }}
                            >
                                <Flag />
                            </span>
                        </Show>
                    )}
                </For>
                <span class={styles.rho} style={{ left: across(road().here.x), top: down(road().here.y) }}>
                    <Rho mood={props.mood} />
                </span>
            </div>
            <p>
                <For each={road().marks}>
                    {({ at, x }) => (
                        <b data-passed={at <= best() || undefined} style={{ left: across(x) }}>
                            {at === 0 ? "Start" : count(at)}
                        </b>
                    )}
                </For>
            </p>
        </div>
    );
}
