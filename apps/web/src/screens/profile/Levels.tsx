import { type Level, levelAt, type PiDigits, xpToReach } from "@spidrun/core";
import { createSignal, For, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";

import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { comeIn } from "../../lib/motion";
import { BackBar } from "../../ui/BackBar";
import { Bar } from "../../ui/Bar";
import { Gem } from "../../ui/Gem";
import { TickIcon } from "../../ui/icons";
import { Rho } from "../../ui/Rho";
import { LevelPage } from "../result/LevelPage";
import styles from "./Levels.module.scss";
import { roadOf, WIDTH } from "./road";

/** How far down the window the player is when the road opens. */
const EYE = 0.52;

const nothing = (): void => {};

interface LevelsProps {
    level: Level;
    pi: PiDigits;
    onBack: () => void;
}

/** Every level so far and the ones ahead, as a road climbed from the bottom. */
export function Levels(props: LevelsProps) {
    let scroll!: HTMLDivElement;
    let climb!: HTMLDivElement;
    const [looking, setLooking] = createSignal<number | null>(null);
    const look = linger(looking, 160);
    const road = () => roadOf(props.level);
    const all = () => xpToReach(props.level.level) + props.level.into;

    onMount(() => {
        scroll.scrollTop = road().here.y - scroll.clientHeight * EYE;
        comeIn(climb, 40, "translateY(14px)", 260);
    });

    return (
        <main class={styles.levels}>
            <div class={styles.head}>
                <BackBar
                    title={`Level ${count(props.level.level)}`}
                    onBack={() => {
                        // The moment in front takes Escape itself.
                        if (looking() === null) {
                            props.onBack();
                        }
                    }}
                />
                <Bar share={props.level.into / props.level.needs} />
                <p>
                    <span>{count(props.level.needs - props.level.into)} XP to go</span>
                    <span>{count(all())} XP in all</span>
                </p>
            </div>
            <div ref={scroll} class={styles.scroll}>
                <div ref={climb} class={styles.climb} style={{ height: `${road().height}px` }}>
                    <svg viewBox={`0 0 ${WIDTH} ${road().height}`} aria-hidden="true">
                        <path class={styles.far} d={road().far} />
                        <path d={road().base} />
                        <path class={styles.walked} d={road().walked} />
                    </svg>
                    <ol reversed>
                        <For each={[...road().stops].reverse()}>
                            {({ level, x, y, isGate, state }) => (
                                <li
                                    data-state={state}
                                    data-kind={isGate ? "gate" : level === 1 ? "start" : undefined}
                                    data-side={x < WIDTH / 2 ? "left" : "right"}
                                    style={{ "--x": `${x}px`, "--y": `${y}px` }}
                                >
                                    <Show
                                        when={state === "reached" && level > 1}
                                        fallback={
                                            <span class={styles.stone}>
                                                <Gem level={level} />
                                            </span>
                                        }
                                    >
                                        <button
                                            type="button"
                                            class={styles.stone}
                                            aria-label={`Look at level ${count(level)}`}
                                            onClick={() => setLooking(level)}
                                        >
                                            <Gem level={level} glints />
                                        </button>
                                    </Show>
                                    <div>
                                        <b>
                                            Level {count(level)}
                                            <Show when={state === "reached" && level > 1}>
                                                <i role="img" aria-label="Reached">
                                                    <TickIcon />
                                                </i>
                                            </Show>
                                        </b>
                                        <Show when={isGate || level === 1}>
                                            <small>{isGate ? "New shape" : "Start"}</small>
                                        </Show>
                                    </div>
                                </li>
                            )}
                        </For>
                    </ol>
                    <p
                        class={styles.here}
                        data-side={road().here.side}
                        style={{ "--x": `${road().here.x}px`, "--y": `${road().here.y}px` }}
                    >
                        <span>
                            <Rho mood="happy" />
                        </span>
                        <b>You</b>
                    </p>
                </div>
            </div>
            <Show when={look.shown()} keyed>
                {(level) => (
                    <Portal>
                        <div class={styles.again} data-going={look.going() || undefined}>
                            <LevelPage
                                again
                                outcome={{
                                    before: { level: levelAt(xpToReach(level) - 1) },
                                    after: { level: levelAt(xpToReach(level)) },
                                }}
                                pi={props.pi}
                                actions={[]}
                                unsaved={false}
                                onSaveAgain={nothing}
                                onStart={nothing}
                                onDone={() => setLooking(null)}
                            />
                        </div>
                    </Portal>
                )}
            </Show>
        </main>
    );
}
