import {
    chunkOf,
    cursorOf,
    isPrompt,
    type KeyEffect,
    lessonPlace,
    PEEKS,
    type PiDigits,
    type Session,
    stepOf,
} from "@spidrun/core";
import { createMemo, For, onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { comeIn } from "../../lib/motion";
import { setShowsPath, showsPath } from "../../lib/settings";
import { lessonAsk, lessonLine, stageName } from "../../lib/words";
import { Bar } from "../../ui/Bar";
import { CloseIcon, TickIcon } from "../../ui/icons";
import type { GuideProps } from "./Guide";
import { Hearts } from "./Hearts";
import { useHeld } from "./held";
import { Keypad } from "./Keypad";
import { LeaveSheet } from "./LeaveSheet";
import styles from "./LessonScreen.module.scss";
import { PeekButton } from "./PeekButton";
import { usePeek } from "./peeking";
import run from "./RunScreen.module.scss";
import { Tape } from "./Tape";
import { useTyping } from "./typing";

/** From this many groups the map shows bars without numbers. */
const MANY = 9;

interface LessonScreenProps {
    session: Session;
    pi: PiDigits;
    leaving: boolean;
    onDigit: (digit: number) => KeyEffect;
    onCheck: () => KeyEffect;
    onTakeBack: () => void;
    onEnd: () => void;
    onPeek: () => void;
    onHide: () => void;
    onCarryOn: () => void;
    onRepeat: () => void;
}

/** From 0 to 1. It never goes back, whatever is asked for again. */
function progress(session: Session): number {
    if (session.complete) {
        return 1;
    }

    if (session.mode !== "learn") {
        const sizes = session.steps.map(({ from, to }) => (to ?? from) - from + 1);
        const sum = (all: readonly number[]): number => all.reduce((a, b) => a + b, 0);

        return (sum(sizes.slice(0, session.step)) + session.reached - session.from + 1) / sum(sizes);
    }

    const { stage, stages } = lessonPlace(session);

    return Math.max(0, session.paused ? stage : stage - 1) / stages;
}

/** The line above the keypad where every step is asked once. A finished one says how it went while it is still there. */
function askOnce(session: Session): { text: string; done?: boolean } {
    const { mode, reached, from, to, missed, aided } = session;

    if (reached === to && mode !== "checkpoint") {
        return { text: missed.length + aided.length > 0 ? "Got there" : "Right!", done: true };
    }

    return { text: isPrompt(session) ? "What comes next?" : `Chunk ${count(chunkOf(from))}` };
}

/** Everything typed step by step: lessons, a group that slipped, checkpoints, reviews and sequences. */
export function LessonScreen(props: LessonScreenProps) {
    const typing = useTyping(props);
    const peeking = usePeek(props);
    /** What helps takes the place of what was wrong. */
    const peek = (): void => {
        typing.forget();
        peeking.peek();
    };
    const view = useHeld(() => props.session);
    const isLesson = () => props.session.mode === "learn";
    const isCopy = () => stepOf(view()).kind === "copy";
    const done = createMemo((most: number) => Math.max(most, progress(props.session)), 0);
    const canPeek = () => PEEKS.has(props.session.mode);
    const ask = createMemo(
        (): { text: string; done?: boolean } => (isLesson() ? { text: lessonAsk(view()) } : askOnce(view())),
        { text: "" },
        { equals: (a, b) => a.text === b.text },
    );
    const copied = () => props.pi.slice(view().from, view().to ?? view().from);
    const settled = linger(() => (props.session.paused ? props.session : null), 140);

    const guide = createMemo((): GuideProps | null => {
        const { from, to } = view();
        const next = cursorOf(view());
        const group = peeking.group();

        if (group) {
            return { digits: props.pi.slice(...group), at: next - group[0], walks: peeking.times() };
        }

        return isCopy() && to !== null
            ? { digits: props.pi.slice(from, to), at: next - from, whole: showsPath() }
            : null;
    });

    return (
        <main
            class={run.run}
            data-lesson={isLesson() || props.session.mode === "sequence" ? "short" : "long"}
            data-leaving={props.leaving || undefined}
        >
            <header class={styles.bar} data-peek={canPeek() || undefined}>
                <button type="button" class={run.close} aria-label="Leave" onClick={typing.leave}>
                    <CloseIcon />
                </button>
                <div
                    class={styles.progress}
                    role="progressbar"
                    aria-label="Progress"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow={Math.round(100 * done())}
                >
                    <Bar share={done()} pace="quick" />
                </div>
                <Show when={props.session.lives !== null}>
                    <Hearts left={props.session.lives ?? 0} />
                </Show>
                <Show when={canPeek()}>
                    <PeekButton
                        hides={isCopy()}
                        disabled={props.session.paused}
                        onPress={() => (isCopy() ? props.onHide() : peek())}
                    />
                </Show>
            </header>
            <Show when={isLesson()}>
                <GroupMap session={view()} />
            </Show>
            <Tape session={view()} pi={props.pi} wrong={typing.wrong()} peeked={peeking.group()} />
            {/* The tape and the guide are only seen, so what is to be copied is said here. */}
            <p class={styles.said} role="status">
                {isCopy() ? `Copy ${[...copied()].join(" ")}` : ""}
            </p>
            <div class={styles.cue}>
                <div class={styles.words} data-under={settled.shown() !== null || undefined}>
                    <Show when={ask()} keyed>
                        {({ text, done }) => (
                            <h1
                                ref={(el) => onMount(() => comeIn(el, 0, "translateY(6px)", 220))}
                                data-done={done || undefined}
                            >
                                <Show when={done}>
                                    <TickIcon />
                                </Show>
                                {text}
                            </h1>
                        )}
                    </Show>
                    <button
                        type="button"
                        class={styles.whole}
                        data-off={!isLesson() || !isCopy() || undefined}
                        aria-pressed={showsPath()}
                        onClick={(event) => {
                            event.currentTarget.blur();
                            setShowsPath(!showsPath());
                        }}
                    >
                        {showsPath() ? "Hide the whole path" : "Show the whole path"}
                    </button>
                </div>
                <Show when={settled.shown()}>
                    {(session) => (
                        <div class={styles.settled} data-going={settled.going() || undefined}>
                            <p>
                                <TickIcon />
                                <span>{stageName(session(), session().groups ?? [])}</span>
                            </p>
                            <button type="button" onClick={() => props.onRepeat()}>
                                Repeat
                            </button>
                            <button
                                type="button"
                                class={styles.go}
                                ref={(el) => onMount(() => el.focus({ preventScroll: true }))}
                                onClick={() => props.onCarryOn()}
                            >
                                Continue
                            </button>
                        </div>
                    )}
                </Show>
            </div>
            <div class={run.hold}>
                <Keypad
                    down={typing.down()}
                    wrong={typing.wrong()}
                    guide={guide()}
                    onDigit={typing.type}
                    onTool={typing.use}
                    idle={isCopy()}
                />
            </div>
            <LeaveSheet
                mode={props.session.mode}
                open={typing.asking() && !props.leaving}
                unchecked={props.session.pending.length > 0}
                reached={props.session.reached}
                onStay={typing.stay}
                onLeave={props.onEnd}
            />
        </main>
    );
}

/** A block for each group with the ones asked for now lit, and the stage in words. */
function GroupMap(props: { session: Session }) {
    const groups = () => props.session.groups ?? [];

    const lookOf = ([from, to]: readonly [number, number]): "now" | "met" | undefined => {
        const { session } = props;

        if (session.to !== null && from >= session.from && to <= session.to) {
            return "now";
        }

        const isMet =
            from < session.from ||
            session.steps
                .slice(0, session.step)
                .some((step) => step.kind === "stage" && step.to !== null && to <= step.to);

        return isMet ? "met" : undefined;
    };

    return (
        <div class={styles.map} data-many={groups().length >= MANY || undefined}>
            <div aria-hidden="true">
                <For each={groups()}>{(group, i) => <i data-look={lookOf(group)}>{i() + 1}</i>}</For>
            </div>
            <p>{lessonLine(props.session)}</p>
        </div>
    );
}
