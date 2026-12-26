import type { DayKey } from "@spidrun/core";
import { batch, createMemo, createSignal, For, onCleanup, onMount, Show, useContext } from "solid-js";

import { dateOf, monthName, yearOf } from "../../lib/calendar";
import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { isCalm } from "../../lib/motion";
import { part, play, smooth } from "../../lib/timeline";
import { whenChanged } from "../../lib/whenChanged";
import { Flag } from "../../ui/Flag";
import { JumpButton } from "../../ui/JumpButton";
import { onKey } from "../../ui/onKey";
import { Rho, Wearing } from "../../ui/Rho";
import type { RhoMood } from "../../ui/rhoArt";
import { sceneryOf } from "../../ui/shop/pathLooks";
import { sparks } from "../../ui/sparks";
import { BubbleBox } from "../learn/Bubble";
import learn from "../learn/Learn.module.scss";
import { beside, ROW, type StopState, SWAY } from "../learn/layout";
import { appear, cheer, leap, leapTimes } from "../learn/moves";
import { DiamondFace, StepFace } from "../learn/Node";
import styles from "./GoalPath.module.scss";
import { doneOf, hereOf, labelOf, type Step, shareOf } from "./steps";
import { knownWords } from "./words";

const TOP = 34;
/** More room over the goal, for its flag. */
const GAP = 24;
/** Room under the goal for its bubble. */
const FOOT = 190;
/** As on the path in Learn. */
const EYE = 0.42;
const NEAR = 500;
/** When the ring begins to fill, and how long it takes. In ms. */
const [CATCH, FILL] = [380, 900];
/** When Rho goes on from the best run before, in ms. */
const WAIT = 700;
/** He leaps over this many stops at most, and begins further on after a run that went over more. */
const FAR = 6;

const xOf = (i: number): number => SWAY[i % SWAY.length] ?? 0;
const sameList = (a: readonly number[], b: readonly number[]): boolean => a.join() === b.join();

interface GoalPathProps {
    steps: readonly Step[];
    /** How far the best ranked run went. */
    best: number;
    /** The best run before, for Rho to go on from. Without one he is where he is. */
    before?: number;
    learned: number;
    today: DayKey;
    /** Nothing on it can be pressed or scrolled. */
    isStill?: boolean;
    /** Rho has gone on to where the best run ends. */
    onThere?: () => void;
    /** Hands over what ends his way there at once. */
    onSetOff?: (finish: () => void) => void;
}

/** The stops to the player's goal, looking and moving as those in Learn do. */
export function GoalPath(props: GoalPathProps) {
    let scroll!: HTMLDivElement;
    let rho!: HTMLButtonElement;
    const wearing = useContext(Wearing);
    const { before } = props;
    const [top, setTop] = createSignal(0);
    const [height, setHeight] = createSignal(0);
    const [open, setOpen] = createSignal<number | "rho" | null>(null);
    const bubble = linger(open, 135);
    /** How many digits the path shows. The ring lags behind it, to fill up in front of the player. */
    const [shown, setShown] = createSignal(before ?? props.best);
    const [caught, setCaught] = createSignal(before !== undefined);
    /** While Rho is in the air: how many stops he has passed. */
    const [passed, setPassed] = createSignal<number | null>(null);
    /** Flags are planted once another goal was picked, not while the page opens. */
    const [isPicked, setPicked] = createSignal(false);
    const [mood, setMood] = createSignal<RhoMood>("waving");

    const goal = () => props.steps.at(-1)?.at ?? 0;
    const topOf = (i: number): number => TOP + i * ROW + (i === props.steps.length - 1 ? GAP : 0);
    const placeOf = createMemo(() => new Map(props.steps.map(({ at }, i) => [at, i])));
    const here = createMemo(() => hereOf(props.steps, shown()));
    const done = () => passed() ?? doneOf(props.steps, shown());
    const isThere = () => props.best >= goal();
    /** Where Rho stands or is about to land. */
    const rhoAt = () => (passed() === null ? here() : hereOf(props.steps, props.best));

    const stateOf = (i: number): StopState =>
        i < done() ? "done" : i === here() && passed() === null ? "now" : "locked";

    const drawn = createMemo(
        () =>
            props.steps
                .filter(
                    (_, i) => topOf(i) > top() - NEAR && topOf(i) < top() + Math.max(height(), 900) + NEAR,
                )
                .map(({ at }) => at),
        [],
        { equals: sameList },
    );

    const eyeOn = (i: number): number => Math.max(0, topOf(i) - scroll.clientHeight * EYE);
    const away = (): "up" | "down" | null => {
        const y = topOf(rhoAt()) - top();

        // Not before the page was measured and stands where it opens.
        return height() === 0 ? null : y < -20 ? "up" : y > height() - 60 ? "down" : null;
    };

    const go = (to: number): void => {
        scroll.scrollTo({ top: to, behavior: isCalm() ? "instant" : "smooth" });
    };

    const stopAt = (i: number): HTMLElement | null =>
        scroll.querySelector<HTMLElement>(`[data-at="${props.steps[i]?.at}"]`);

    /** The ring of the stop he has come to fills up from nothing. */
    const fillRing = (delay: number): void => {
        setCaught(false);
        const timer = setTimeout(() => setCaught(true), delay);
        onCleanup(() => clearTimeout(timer));
    };

    /** Rho goes on from the best run before to this one. */
    const goOn = (from: number): void => {
        const end = hereOf(props.steps, props.best);
        const start = Math.max(from, end - FAR);
        const reached = doneOf(props.steps, props.best);
        const isMoving = start < end;
        const far = Math.hypot(xOf(start) - xOf(end), topOf(end) - topOf(start));
        const { ready, air, all } = leapTimes(far);
        const length = isMoving ? all : FILL;
        let isOff = false;

        /** So many stops are done by now, and those that weren't yet give a hop. */
        const pass = (count: number): void => {
            const from = passed() ?? start;
            setPassed(count);

            for (let i = from; i < count; i++) {
                const stop = stopAt(i);
                stop && cheer(stop, 0);
            }
        };

        const show = play(
            WAIT + length,
            (now) => {
                const ms = now - WAIT;

                if (ms < 0) {
                    return;
                }

                if (!isOff) {
                    isOff = true;

                    if (isMoving) {
                        // The stop he was at is the first that is done.
                        pass(start + 1);
                        leap(rho, beside(xOf(start)) - beside(xOf(end)), topOf(start) - topOf(end));
                    } else {
                        setShown(props.best);
                        cheer(rho, 0);
                    }
                }

                if (isMoving) {
                    scroll.scrollTop = eyeOn(start) + (eyeOn(end) - eyeOn(start)) * smooth(part(ms, 0, all));
                    pass(start + 1 + Math.floor(part(ms, ready, air) * (reached - start - 1)));
                }
            },
            () => {
                for (const animation of rho.getAnimations({ subtree: true })) {
                    if (!(animation instanceof CSSAnimation)) {
                        animation.finish();
                    }
                }

                batch(() => {
                    setCaught(!isMoving);
                    setPassed(null);
                    setShown(props.best);
                    setMood(isThere() ? "cheer" : "happy");
                });

                const goalStop = isThere() ? stopAt(end) : null;

                if (goalStop) {
                    sparks(goalStop, "var(--go)");
                    cheer(rho, 60);
                } else if (isMoving) {
                    fillRing(60);
                }

                props.onThere?.();
            },
        );

        props.onSetOff?.(show.finish);
        onCleanup(show.stop);
    };

    onMount(() => {
        const watcher = new ResizeObserver(() => setHeight(scroll.clientHeight));
        watcher.observe(scroll);
        onCleanup(() => watcher.disconnect());

        if (before === undefined) {
            scroll.scrollTop = eyeOn(here());
            fillRing(CATCH);
        } else {
            const end = hereOf(props.steps, props.best);
            const start = Math.max(here(), end - FAR);
            setShown(Math.max(before, props.steps[start - 1]?.at ?? 0));
            scroll.scrollTop = eyeOn(start);
            goOn(start);
        }

        setTop(scroll.scrollTop);
    });

    whenChanged(
        () => props.steps,
        (now, was) => {
            const old = new Set(was.map(({ at }) => at));
            setOpen(null);
            setPicked(true);

            for (const [i, { at }] of now.entries()) {
                const stop = old.has(at) ? null : stopAt(i);
                stop && appear(stop, 60 * Math.min(8, Math.max(0, i - here())));
            }

            const from = was[hereOf(was, props.best)]?.at;
            const i = placeOf().get(from ?? 0);

            // The next goal is set at the flag, and he sets off from there.
            if (i !== undefined && i !== here()) {
                leap(rho, beside(xOf(i)) - beside(xOf(here())), topOf(i) - topOf(here()));
                setMood("happy");
                fillRing(isCalm() ? 0 : 700);
            }

            go(eyeOn(here()));
        },
    );

    onKey((event) => {
        if (event.key === "Escape" && open() !== null) {
            event.preventDefault();
            setOpen(null);
        }
    }, true);

    const press = (what: number | "rho"): void => {
        setOpen((now) => (now === what ? null : what));
    };

    return (
        <div class={styles.way}>
            {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: Escape closes the bubble too. */}
            <div
                ref={scroll}
                class={learn.scroll}
                style={sceneryOf(wearing().path)}
                data-scenery={wearing().path ? "" : undefined}
                data-still={props.isStill || undefined}
                inert={props.isStill}
                onScroll={() => setTop(scroll.scrollTop)}
                onClick={(event) => {
                    const isOnSomething = event
                        .composedPath()
                        .some((el) => el instanceof Element && el.matches("button, [data-bubble]"));

                    if (!isOnSomething) {
                        setOpen(null);
                    }
                }}
            >
                <div
                    class={learn.path}
                    style={{ height: `${topOf(props.steps.length - 1) + (props.isStill ? 130 : FOOT)}px` }}
                >
                    <For each={drawn()}>
                        {(at) => {
                            const i = () => placeOf().get(at) ?? 0;
                            const step = () => props.steps[i()];
                            const state = createMemo(() => stateOf(i()));
                            const parts = () =>
                                state() === "now"
                                    ? [{ digits: 1, done: caught() ? shareOf(props.steps, shown()) : 0 }]
                                    : undefined;

                            return (
                                <button
                                    type="button"
                                    class={learn.stop}
                                    style={{ top: `${topOf(i())}px`, "--x": `${xOf(i())}px` }}
                                    aria-label={`${count(at)} digits, ${SAID[state()]}${step()?.flag === "goal" ? ", your goal" : ""}`}
                                    aria-expanded={open() === at}
                                    data-at={at}
                                    data-state={state()}
                                    onClick={() => press(at)}
                                >
                                    <Show
                                        when={step()?.isLarge}
                                        fallback={
                                            <StepFace
                                                label={labelOf(at)}
                                                state={state()}
                                                parts={parts()}
                                                lively
                                            />
                                        }
                                    >
                                        <DiamondFace
                                            label={labelOf(at)}
                                            state={state()}
                                            parts={parts()}
                                            lively
                                        />
                                    </Show>
                                    <Show when={step()?.flag}>
                                        <span class={learn.flag}>
                                            <Flag planted={isPicked()} />
                                        </span>
                                    </Show>
                                </button>
                            );
                        }}
                    </For>
                    <button
                        ref={rho}
                        type="button"
                        class={learn.rho}
                        style={{ top: `${topOf(rhoAt()) - 8}px`, "--x": `${beside(xOf(rhoAt()))}px` }}
                        aria-label="Talk to Rho"
                        aria-expanded={open() === "rho"}
                        onClick={() => {
                            press("rho");

                            if (open() === "rho") {
                                cheer(rho, 0);
                            }
                        }}
                    >
                        <Rho mood={mood()} />
                    </button>
                    <Show when={bubble.shown()} keyed>
                        {(what) => {
                            const i = what === "rho" ? here() : (placeOf().get(what) ?? 0);

                            return (
                                <BubbleBox
                                    top={topOf(i) + (what === "rho" ? 104 : 99)}
                                    x={what === "rho" ? beside(xOf(i)) : xOf(i)}
                                    quiet
                                    going={bubble.going()}
                                    scroll={scroll}
                                >
                                    <Show
                                        when={what !== "rho" && props.steps[i]}
                                        fallback={
                                            <RhoSays
                                                best={props.best}
                                                learned={props.learned}
                                                goal={goal()}
                                            />
                                        }
                                    >
                                        {(step) => (
                                            <AboutStep step={step()} best={props.best} today={props.today} />
                                        )}
                                    </Show>
                                </BubbleBox>
                            );
                        }}
                    </Show>
                </div>
            </div>
            <JumpButton
                away={open() === null && !props.isStill ? away() : null}
                onJump={() => go(eyeOn(rhoAt()))}
            />
        </div>
    );
}

const SAID: Record<StopState, string> = { done: "reached", now: "next", locked: "ahead" };

function AboutStep(props: { step: Step; best: number; today: DayKey }) {
    const { step, best } = props;
    const { at, day, flag } = step;
    const date =
        day &&
        `${dateOf(day)} ${monthName(day)}${yearOf(day) === yearOf(props.today) ? "" : ` ${yearOf(day)}`}`;

    return (
        <>
            <h2>{flag === "goal" ? `Your goal: ${count(at)}` : `${count(at)} digits`}</h2>
            <p>
                {at > best
                    ? `${count(at - best)} more than your best run`
                    : `${flag ? "A goal you reached" : "Reached"}${date ? ` on ${date}` : ""}`}
            </p>
        </>
    );
}

function RhoSays(props: { best: number; learned: number; goal: number }) {
    const words = knownWords(props.best, props.learned, props.goal);

    return (
        <>
            <h2>{props.best > 0 ? `Your best run is ${count(props.best)}` : "Your first run starts here"}</h2>
            <Show when={words}>
                <p>{words}</p>
            </Show>
        </>
    );
}
