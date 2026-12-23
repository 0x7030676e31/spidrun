import {
    type Activity,
    CHECKPOINT_EVERY,
    type ChunkMedal,
    chunkSpan,
    type Learning,
    type NextUp,
} from "@spidrun/core";
import { For, type JSX, Match, onMount, Show, Switch } from "solid-js";

import { count } from "../../lib/format";
import { xpShare, xpWords } from "../../lib/medalLook";
import { isCalm } from "../../lib/motion";
import { chunkDigits, digitsOf } from "../../lib/words";
import { Bar } from "../../ui/Bar";
import { Button } from "../../ui/Button";
import { Medal } from "../../ui/Medal";
import styles from "./Bubble.module.scss";
import { type Stop, type StopState, stopTop, stopX } from "./layout";
import type { Part } from "./Node";

interface BubbleProps {
    stop: Stop;
    state: StopState;
    next: NextUp;
    learning: Learning;
    medals: readonly ChunkMedal[];
    parts: readonly Part[];
    going: boolean;
    /** What the path scrolls in, to bring the whole bubble into view. */
    scroll: HTMLElement;
    onStart: (activity: Activity) => void;
    onEdit: (chunk: number) => void;
}

/** What a stop on the path offers, right under it. */
export function Bubble(props: BubbleProps) {
    let bubble!: HTMLDivElement;
    const { stop } = props;

    onMount(() => {
        // From its place in the path, because it is still growing to its size.
        const path = bubble.offsetParent?.getBoundingClientRect().top ?? 0;
        const bottom = path + bubble.offsetTop + bubble.offsetHeight;
        const under = bottom - props.scroll.getBoundingClientRect().bottom + 20;

        if (under > 0) {
            props.scroll.scrollBy({ top: under, behavior: isCalm() ? "instant" : "smooth" });
        }
    });

    return (
        <div
            ref={bubble}
            class={styles.bubble}
            style={{ top: `${stopTop(stop) + 98}px`, "--x": `${stopX(stop)}px` }}
            data-bubble=""
            data-quiet={props.state === "locked" || undefined}
            data-going={props.going || undefined}
            inert={props.going}
        >
            {"chunk" in stop ? (
                <AboutChunk {...props} chunk={stop.chunk} />
            ) : (
                <AboutCheckpoint {...props} index={stop.checkpoint} />
            )}
        </div>
    );
}

function AboutChunk(props: BubbleProps & { chunk: number }) {
    const { chunk } = props;
    const done = () => props.parts.filter((part) => part.done === 1).length;
    const isStarted = () => props.parts.some((part) => part.done > 0);
    const section = () => (props.next.kind === "lesson" ? props.next.section : 0);

    const Edit = () => <Second onPress={() => props.onEdit(chunk)}>Edit groups</Second>;
    const practice = () => props.onStart({ mode: "practice", chunk });

    return (
        <>
            <h2>Chunk {count(chunk)}</h2>
            <Switch>
                <Match when={props.state === "locked"}>
                    <p>
                        {chunk % CHECKPOINT_EVERY === 1
                            ? "Pass the checkpoint to unlock it."
                            : `Learn chunk ${count(chunk - 1)} to unlock it.`}
                    </p>
                </Match>
                <Match when={props.state === "done"}>
                    <p>{chunkDigits(chunk)}</p>
                    <Show when={props.medals[chunk - 1]}>
                        {(own) => (
                            <>
                                <span class={styles.medal}>
                                    <Medal medal={own().medal} />
                                </span>
                                <div class={styles.xp}>
                                    <Bar share={xpShare(own())} />
                                    <p>{xpWords(own())}</p>
                                </div>
                            </>
                        )}
                    </Show>
                    <Button kind="main" onClick={practice}>
                        Practice
                    </Button>
                    <Edit />
                </Match>
                <Match when={props.next.kind === "pass"}>
                    <p>{chunkDigits(chunk)}</p>
                    <p>
                        Every section is done. Now type all 100 in one go.
                        {props.learning.furthest > 0 ? ` Your best is ${props.learning.furthest}.` : ""}
                    </p>
                    <Button kind="main" onClick={() => props.onStart({ mode: "pass", chunk })}>
                        Start the perfect pass
                    </Button>
                    <div class={styles.pair}>
                        <Second onPress={practice}>Practice first</Second>
                        <Edit />
                    </div>
                </Match>
                <Match when={props.next.kind === "lesson"}>
                    <p>{chunkDigits(chunk)}</p>
                    <div
                        class={styles.sections}
                        role="img"
                        aria-label={`${done()} of ${props.parts.length} sections done`}
                    >
                        <For each={props.parts}>
                            {(part) => (
                                <i style={{ "flex-grow": part.digits }}>
                                    <u style={{ transform: `scaleX(${part.done})` }} />
                                </i>
                            )}
                        </For>
                    </div>
                    <Button
                        kind="main"
                        onClick={() => props.onStart({ mode: "learn", chunk, section: section() })}
                    >
                        {isStarted() ? "Continue" : "Start"} section {section() + 1}
                    </Button>
                    <Edit />
                </Match>
            </Switch>
        </>
    );
}

function AboutCheckpoint(props: BubbleProps & { index: number }) {
    const { index } = props;
    const digits = digitsOf([
        chunkSpan(index * CHECKPOINT_EVERY + 1)[0],
        chunkSpan((index + 1) * CHECKPOINT_EVERY)[1],
    ]);

    return (
        <>
            <h2>Checkpoint</h2>
            <Show
                when={props.state !== "locked"}
                fallback={<p>Learn the ten chunks before it to open it.</p>}
            >
                <p>{digits}</p>
                <p>
                    {props.state === "done"
                        ? "Passed. Run it again whenever you like."
                        : "25 digits from each chunk. You can miss twice."}
                </p>
                <Button kind="main" onClick={() => props.onStart({ mode: "checkpoint", index })}>
                    {props.state === "done" ? "Again" : "Start"}
                </Button>
            </Show>
        </>
    );
}

function Second(props: { children: JSX.Element; onPress: () => void }) {
    return (
        <button type="button" class={styles.second} onClick={() => props.onPress()}>
            {props.children}
        </button>
    );
}
