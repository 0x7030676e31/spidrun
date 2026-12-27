import {
    type Activity,
    CHECKPOINT_EVERY,
    type ChunkMedal,
    chunkSpan,
    type Learning,
    type NextUp,
} from "@spidrun/core";
import { type JSX, Match, onMount, Show, Switch } from "solid-js";

import { count } from "../../lib/format";
import { xpShare, xpWords } from "../../lib/medalLook";
import { isCalm } from "../../lib/motion";
import { chunkDigits, digitsOf } from "../../lib/words";
import { Bar, Bars } from "../../ui/Bar";
import { Button } from "../../ui/Button";
import { Medal } from "../../ui/Medal";
import styles from "./Bubble.module.scss";
import { besideX, type Pressed, type Stop, type StopState, stopTop, stopX } from "./layout";
import { type Part, Pennant } from "./Node";

interface BubbleProps {
    about: Pressed;
    /** Where the player is. */
    at: Stop;
    state: StopState;
    next: NextUp;
    learning: Learning;
    medals: readonly ChunkMedal[];
    parts: readonly Part[];
    /** The player's own goal in digits, if it is in this chunk. */
    goal: number | null;
    /** The longest ranked run. */
    best: number;
    going: boolean;
    /** What the path scrolls in, to bring the whole bubble into view. */
    scroll: HTMLElement;
    onStart: (activity: Activity) => void;
    onEdit: (chunk: number) => void;
}

interface BubbleBoxProps {
    /** Where its corner points to, in px: from the top of the path, and from its middle. */
    top: number;
    x: number;
    quiet: boolean;
    going: boolean;
    /** What the path scrolls in, to bring the whole bubble into view. */
    scroll: HTMLElement;
    children: JSX.Element;
}

export function BubbleBox(props: BubbleBoxProps) {
    let bubble!: HTMLDivElement;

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
            style={{ top: `${props.top}px`, "--x": `${props.x}px` }}
            data-bubble=""
            data-quiet={props.quiet || undefined}
            data-going={props.going || undefined}
            inert={props.going}
        >
            {props.children}
        </div>
    );
}

/** What a stop on the path offers, or what Rho says, right under it. */
export function Bubble(props: BubbleProps) {
    const { about, at } = props;
    const [top, x] = about === "rho" ? [stopTop(at) + 104, besideX(at)] : [stopTop(about) + 99, stopX(about)];

    return (
        <BubbleBox top={top} x={x} quiet={props.state === "locked"} going={props.going} scroll={props.scroll}>
            {about === "rho" ? (
                <RhoSays {...props} />
            ) : "chunk" in about ? (
                <AboutChunk {...props} chunk={about.chunk} />
            ) : (
                <AboutCheckpoint {...props} index={about.checkpoint} />
            )}
        </BubbleBox>
    );
}

/** He asks for what comes next. */
function RhoSays(props: BubbleProps) {
    const { next } = props;

    const invite = (): { words: string; button: string; activity: Activity } => {
        if (next.kind === "checkpoint") {
            const { index } = next;

            return props.learning.checkpoints > index
                ? {
                      words: "You know every digit here. Once more?",
                      button: "Start checkpoint",
                      activity: { mode: "checkpoint", index },
                  }
                : {
                      words: "Ten chunks! Let's see what stuck.",
                      button: "Start checkpoint",
                      activity: { mode: "checkpoint", index },
                  };
        }

        const { chunk } = next;

        if (next.kind === "pass") {
            return {
                words: "Every section done. All 100 in one go?",
                button: "Start the perfect pass",
                activity: { mode: "pass", chunk },
            };
        }

        const { section } = next;
        const left = props.parts.length - section;
        const isFresh = props.parts.every((part) => part.done === 0);

        return {
            words: isFresh
                ? "A fresh chunk. Shall we?"
                : left === 1
                  ? "Last section! Finish it with me?"
                  : `${left} sections to go. Shall we?`,
            button: isFresh ? "Start" : "Continue",
            activity: { mode: "learn", chunk, section },
        };
    };
    const { words, button, activity } = invite();

    return (
        <>
            <h2>{words}</h2>
            <Button kind="main" onClick={() => props.onStart(activity)}>
                {button}
            </Button>
        </>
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
            <Show when={props.goal}>
                {(goal) => (
                    <p class={styles.goal} data-reached={props.best >= goal() || undefined}>
                        <Pennant />
                        {props.best >= goal() ? "Goal reached" : "Your goal"}: {count(goal())} digits
                    </p>
                )}
            </Show>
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
                        <Bars parts={props.parts.map(({ digits, done }) => ({ digits, share: done }))} />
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
                fallback={<p>Learn the ten chunks before it to unlock it.</p>}
            >
                <p>{digits}</p>
                <p>
                    {props.state === "done"
                        ? "Passed. Run it again whenever you like."
                        : "25 digits from each chunk. You can make two mistakes."}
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
