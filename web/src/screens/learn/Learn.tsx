import {
    type Activity,
    CHECKPOINT_EVERY,
    type ChunkMedal,
    chunkOf,
    type Learning,
    nextUp,
    type PiDigits,
    type Plan,
    type Plans,
    sectionShare,
} from "@spidrun/core";
import { createMemo, createSignal, For, onCleanup, onMount, Show, untrack, useContext } from "solid-js";

import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { MEDAL_NAMES } from "../../lib/medalLook";
import { isCalm } from "../../lib/motion";
import type { News } from "../../lib/news";
import { rememberAs } from "../../lib/remember";
import { play, smooth } from "../../lib/timeline";
import { digitsOf } from "../../lib/words";
import { ListIcon } from "../../ui/icons";
import { JumpButton } from "../../ui/JumpButton";
import { onKey } from "../../ui/onKey";
import { Rho, Wearing } from "../../ui/Rho";
import { sceneryOf } from "../../ui/shop/pathLooks";
import { Bubble } from "./Bubble";
import { GroupEditor } from "./GroupEditor";
import { JumpSheet } from "./JumpSheet";
import styles from "./Learn.module.scss";
import {
    besideX,
    hasMore,
    type Pressed,
    pathHeight,
    type Stop,
    shownUnits,
    standing,
    stateOf,
    stopTop,
    stopX,
    unitOf,
    unitTop,
} from "./layout";
import { appear, cheer, leap, plant } from "./moves";
import { ChunkFace, DiamondFace, type GoalHere, type Part, partsOf } from "./Node";
import { startSpecks } from "./specks";

/** How far down the window the player's own stop is kept. */
const EYE = 0.42;
/** Units are drawn from this far above the window to this far below. */
const NEAR = 500;

/** How long the goal's stone is in view before its flag falls in, in ms. */
const LOOKS = 900;

interface LearnProps {
    learning: Learning;
    medals: readonly ChunkMedal[];
    plans: Plans;
    pi: PiDigits;
    /** What the last session changed. Shown once, when the path appears. */
    news: News | null;
    /** The player's own goal in digits, once they picked one. */
    goal: number | null;
    /** The longest ranked run. */
    best: number;
    onStart: (activity: Activity) => void;
    onShowKnown: () => void;
    onRegroup: (chunk: number, plan: Plan) => Promise<void>;
    /** A chunk to go to and open, once. */
    visit: number | null;
    onVisited: () => void;
}

const sameList = (a: readonly number[], b: readonly number[]): boolean => a.join() === b.join();
const sameStop = (a: Pressed, b: Pressed): boolean => JSON.stringify(a) === JSON.stringify(b);

/** When each chunk just shown to be known lights up, in ms. They come faster and faster. */
function lightTimes(chunks: readonly number[]): Map<number, number> {
    let at = 420;

    return new Map(
        chunks.map((chunk, i) => {
            const time = at;
            at += Math.max(60, 190 - i * 12);

            return [chunk, time];
        }),
    );
}

export function Learn(props: LearnProps) {
    const wearing = useContext(Wearing);
    let scroll!: HTMLDivElement;
    let rho!: HTMLButtonElement;
    const news = untrack(() => props.news);
    const born = performance.now();
    /** The last goal whose flag was seen in its slot. */
    const [planted, setPlanted] = rememberAs("planted", 0, (kept) =>
        typeof kept === "number" ? kept : null,
    );
    const next = createMemo(() => nextUp(props.learning, props.plans));
    const at = createMemo(() => standing(next()));
    const was = news && standing(nextUp(news.before, props.plans));
    const lights = lightTimes(news && news.learned.length > 1 ? news.learned : []);
    const [top, setTop] = createSignal(0);
    const [height, setHeight] = createSignal(0);
    const [open, setOpen] = createSignal<Pressed | null>(null);
    const [listing, setListing] = createSignal(false);
    const [editing, setEditing] = createSignal<number | null>(null);
    // The ring first shows the sections as they were, and then fills up to what is done now.
    const [caught, setCaught] = createSignal(news === null);
    const bubble = linger(open, 135);
    const units = () => shownUnits(at());

    const drawn = createMemo(
        () =>
            Array.from({ length: units() }, (_, unit) => unit).filter(
                (unit) =>
                    unitTop(unit + 1) > top() - NEAR &&
                    unitTop(unit) < top() + Math.max(height(), 900) + NEAR,
            ),
        [],
        { equals: sameList },
    );

    const unit = createMemo(() => {
        const eye = top() + height() * EYE;
        let last = 0;

        while (last + 1 < units() && unitTop(last + 1) <= eye) {
            last++;
        }

        return last;
    });

    const parts = createMemo((): Part[] => {
        const place = at();

        if (!("chunk" in place)) {
            return [];
        }

        const clean = caught() ? props.learning.clean : (news?.before.clean ?? []);

        return partsOf(props.plans, place.chunk, (groups) => sectionShare(groups, clean));
    });

    const goalAt = (stop: Stop): GoalHere | undefined =>
        props.goal === null || !("chunk" in stop) || stop.chunk !== chunkOf(props.goal)
            ? undefined
            : props.best >= props.goal && planted() === props.goal
              ? "reached"
              : "ahead";

    /** The flag of a goal that was just reached falls into its slot, once the player sees it there. */
    const plantIn = (el: HTMLElement, goal: number): void => {
        let wait: ReturnType<typeof setTimeout> | undefined;
        const seen = new IntersectionObserver(
            ([entry]) => {
                clearTimeout(wait);

                if (entry?.isIntersecting) {
                    wait = setTimeout(() => {
                        seen.disconnect();
                        setPlanted(goal);
                        plant(el);
                    }, LOOKS);
                }
            },
            { root: scroll, threshold: 1 },
        );

        seen.observe(el);
        onCleanup(() => {
            clearTimeout(wait);
            seen.disconnect();
        });
    };

    const eyeOn = (stop: Stop): number => Math.max(0, stopTop(stop) - scroll.clientHeight * EYE);
    const away = (): "up" | "down" | null => {
        const y = stopTop(at()) - top();

        // Not before the page was measured and stands where it opens.
        return height() === 0 ? null : y < -20 ? "up" : y > height() - 60 ? "down" : null;
    };

    /** Scrolls gently from start to end. A finger or the wheel takes over. */
    const glide = (to: number, ms: number): void => {
        const from = scroll.scrollTop;
        const way = play(
            ms,
            (now) => {
                scroll.scrollTop = from + (to - from) * smooth(now / ms);
            },
            () => {},
        );

        for (const event of ["pointerdown", "wheel"]) {
            scroll.addEventListener(event, way.stop, { once: true, passive: true });
        }

        onCleanup(way.stop);
    };

    const go = (to: number): void => {
        scroll.scrollTo({ top: to, behavior: isCalm() ? "instant" : "smooth" });
    };

    onMount(() => {
        const watcher = new ResizeObserver(() => setHeight(scroll.clientHeight));
        watcher.observe(scroll);
        onCleanup(() => watcher.disconnect());

        const here = at();
        const hasMoved = was !== null && !sameStop(was, here);
        scroll.scrollTop = lights.size > 0 ? 0 : eyeOn(hasMoved && !isCalm() ? was : here);
        setTop(scroll.scrollTop);

        onCleanup(startSpecks(scroll));

        const { visit } = props;

        if (visit !== null) {
            scroll.scrollTop = eyeOn({ chunk: visit });
            setTop(scroll.scrollTop);
            setOpen({ chunk: visit });
            props.onVisited();
            return;
        }

        const catchUp = setTimeout(() => setCaught(true), 380);
        onCleanup(() => clearTimeout(catchUp));

        if (lights.size > 0) {
            glide(eyeOn(here), Math.max(...lights.values()) + 600);
        } else if (hasMoved) {
            const x = besideX(was) - besideX(here);
            const y = stopTop(was) - stopTop(here);
            leap(rho, x, y);
            glide(eyeOn(here), Math.min(1500, 820 + Math.abs(y)));
        } else if (news?.section) {
            cheer(rho, 320);
        }
    });

    onKey((event) => {
        if (event.key === "Escape" && open() !== null) {
            event.preventDefault();
            setOpen(null);
        }
    });

    const light = (el: HTMLElement, stop: Stop): void => {
        const { goal } = props;

        if (goal !== null && goalAt(stop) === "ahead" && props.best >= goal) {
            plantIn(el, goal);
        }

        const time = "chunk" in stop ? lights.get(stop.chunk) : undefined;

        if (time !== undefined) {
            appear(el, Math.max(0, born + time - performance.now()));
        } else if ("chunk" in stop && news?.raised.includes(stop.chunk)) {
            cheer(el, 420);
        } else if (was && !sameStop(was, at()) && sameStop(stop, at())) {
            cheer(el, lights.size > 0 ? Math.max(...lights.values()) + 500 : 820);
        }
    };

    const press = (what: Pressed): void => {
        setOpen((now) => (now && sameStop(now, what) ? null : what));
    };

    const start = (activity: Activity): void => {
        setOpen(null);
        props.onStart(activity);
    };

    return (
        <main class={styles.learn}>
            <header class={styles.head}>
                <div>
                    <h1>{digitsOf(spanOfUnit(unit()))}</h1>
                    <p>{learnedOf(unit(), props.learning)}</p>
                </div>
                <button type="button" aria-label="Jump to other digits" onClick={() => setListing(true)}>
                    <ListIcon />
                </button>
            </header>
            {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: Escape closes the bubble too. */}
            <div
                ref={scroll}
                class={styles.scroll}
                style={{ ...sceneryOf(wearing().path), "--path": `${pathHeight(units())}px` }}
                data-scenery={wearing().path ? "" : undefined}
                onScroll={() => setTop(scroll.scrollTop)}
                onClick={(event) => {
                    // By now what was tapped may be drawn anew, like Rho, so the way it came counts.
                    const isOnSomething = event
                        .composedPath()
                        .some((el) => el instanceof Element && el.matches("button, [data-bubble]"));

                    if (!isOnSomething) {
                        setOpen(null);
                    }
                }}
            >
                <div class={styles.path} style={{ height: `${pathHeight(units())}px` }}>
                    <For each={drawn()}>
                        {(index) => (
                            <Unit
                                unit={index}
                                learning={props.learning}
                                medals={props.medals}
                                at={at()}
                                parts={parts()}
                                isReady={next().kind === "pass"}
                                open={open()}
                                goalAt={goalAt}
                                onLight={light}
                                onOpen={press}
                            />
                        )}
                    </For>
                    <button
                        ref={rho}
                        type="button"
                        class={styles.rho}
                        style={{ top: `${stopTop(at()) - 8}px`, "--x": `${besideX(at())}px` }}
                        aria-label="Talk to Rho"
                        aria-expanded={open() === "rho"}
                        onClick={() => {
                            press("rho");

                            if (open() === "rho") {
                                cheer(rho, 0);
                            }
                        }}
                    >
                        <Rho mood={open() === "rho" ? "happy" : news ? "cheer" : "waving"} />
                    </button>
                    <Show when={hasMore(units())}>
                        <p class={styles.more} style={{ top: `${unitTop(units()) + 20}px` }}>
                            More opens at digit {count((units() - 1) * CHECKPOINT_EVERY * 100 + 1)}
                        </p>
                    </Show>
                    <Show when={bubble.shown()} keyed>
                        {(what) => (
                            <Bubble
                                about={what}
                                at={at()}
                                state={what === "rho" ? "now" : stateOf(what, props.learning, at())}
                                next={next()}
                                learning={props.learning}
                                medals={props.medals}
                                parts={parts()}
                                goal={what !== "rho" && goalAt(what) ? props.goal : null}
                                best={props.best}
                                going={bubble.going()}
                                scroll={scroll}
                                onStart={start}
                                onEdit={(chunk) => {
                                    setOpen(null);
                                    setEditing(chunk);
                                }}
                            />
                        )}
                    </Show>
                </div>
            </div>
            <JumpButton away={open() === null ? away() : null} onJump={() => go(eyeOn(at()))} />
            <JumpSheet
                open={listing()}
                unit={unit()}
                units={units()}
                learning={props.learning}
                medals={props.medals}
                at={at()}
                onClose={() => setListing(false)}
                onPick={(to) => {
                    setListing(false);
                    go(to === unitOf(at()) ? eyeOn(at()) : to === 0 ? 0 : unitTop(to));
                }}
                onShowKnown={() => {
                    setListing(false);
                    props.onShowKnown();
                }}
            />
            <GroupEditor
                chunk={editing()}
                plans={props.plans}
                pi={props.pi}
                onSave={props.onRegroup}
                onClose={() => setEditing(null)}
            />
        </main>
    );
}

function spanOfUnit(unit: number): [number, number] {
    const digits = CHECKPOINT_EVERY * 100;

    return [unit * digits + 1, (unit + 1) * digits];
}

export function learnedIn(unit: number, { learned }: Learning): number {
    return Math.max(0, Math.min(CHECKPOINT_EVERY, learned - unit * CHECKPOINT_EVERY));
}

function learnedOf(unit: number, learning: Learning): string {
    const learned = learnedIn(unit, learning);

    if (learned === CHECKPOINT_EVERY) {
        return unit < learning.checkpoints ? "All 10 chunks learned" : "Checkpoint next";
    }

    return learned > 0
        ? `${learned} of ${CHECKPOINT_EVERY} chunks learned`
        : unit === learning.checkpoints && learning.clean.length > 0
          ? "Just started"
          : "Not started";
}

interface UnitProps {
    unit: number;
    learning: Learning;
    medals: readonly ChunkMedal[];
    at: Stop;
    parts: readonly Part[];
    /** Only the perfect pass of the current chunk is left. */
    isReady: boolean;
    open: Pressed | null;
    goalAt: (stop: Stop) => GoalHere | undefined;
    onLight: (el: HTMLElement, stop: Stop) => void;
    onOpen: (stop: Stop) => void;
}

function Unit(props: UnitProps) {
    const chunks = Array.from(
        { length: CHECKPOINT_EVERY },
        (_, i): Stop => ({ chunk: props.unit * CHECKPOINT_EVERY + i + 1 }),
    );
    const stops: Stop[] = [...chunks, { checkpoint: props.unit }];
    const said = { done: "learned", now: "current", locked: "locked" };
    const goalSaid = { none: "", ahead: ", your goal", reached: ", your goal, reached" };

    return (
        <section aria-label={digitsOf(spanOfUnit(props.unit))}>
            <Show when={props.unit > 0}>
                <p class={styles.mark} style={{ top: `${unitTop(props.unit)}px` }}>
                    {digitsOf(spanOfUnit(props.unit))}
                </p>
            </Show>
            <For each={stops}>
                {(stop) => {
                    const state = createMemo(() => stateOf(stop, props.learning, props.at));
                    const medal = () => ("chunk" in stop ? props.medals[stop.chunk - 1]?.medal : undefined);
                    const waits = () => state() === "now" && props.isReady;

                    return (
                        <button
                            type="button"
                            ref={(el) => onMount(() => props.onLight(el, stop))}
                            class={styles.stop}
                            style={{ top: `${stopTop(stop)}px`, "--x": `${stopX(stop)}px` }}
                            aria-label={`${"chunk" in stop ? `Chunk ${count(stop.chunk)}` : `Checkpoint at ${count((stop.checkpoint + 1) * 1000)} digits`}, ${said[state()]}${waits() ? ", all 100 in one go" : ""}${medal() ? `, ${MEDAL_NAMES[medal() ?? "bronze"]} medal` : ""}${goalSaid[props.goalAt(stop) ?? "none"]}`}
                            aria-expanded={props.open !== null && sameStop(props.open, stop)}
                            data-state={state()}
                            onClick={() => props.onOpen(stop)}
                        >
                            {"chunk" in stop ? (
                                <ChunkFace
                                    chunk={stop.chunk}
                                    state={state()}
                                    medal={medal()}
                                    parts={state() === "now" ? props.parts : undefined}
                                    waits={waits()}
                                    goal={props.goalAt(stop)}
                                    lively
                                />
                            ) : (
                                <DiamondFace label={`${count(stop.checkpoint + 1)}K`} state={state()} />
                            )}
                        </button>
                    );
                }}
            </For>
        </section>
    );
}
