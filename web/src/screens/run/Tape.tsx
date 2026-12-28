import {
    covers,
    cursorOf,
    isPrompt,
    type Mode,
    type PiDigits,
    PROMPT,
    type Session,
    type Span,
    stepOf,
} from "@spidrun/core";
import {
    batch,
    createEffect,
    createMemo,
    createSignal,
    For,
    on,
    onCleanup,
    onMount,
    Show,
    useContext,
} from "solid-js";

import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { whenChanged } from "../../lib/whenChanged";
import { Wearing } from "../../ui/Rho";
import { Glyphs } from "../../ui/shop/Glyphs";
import styles from "./Tape.module.scss";

/** Twenty digits to a line, so a hundred is always five. */
const PER_LINE = 20;
const LINE = 42;
/** Extra room above each new hundred for its label. */
const LABEL = 30;
/** Lines kept above the one being typed; older ones have long faded out. */
const KEPT = 12;
/** Where the first line sits and how far down it goes from there, in parts of the height. After that the lines move up. */
const FIRST_AT = 0.3;
const LOWEST_AT = 0.6;
/** Above pi's first line once there is more to see than fits, in px. */
const ABOVE = 8;
/** Lines are drawn this far above and below what is seen, in parts of the height. */
const SPARE = 0.6;

const lineOf = (pos: number): number => Math.floor((pos - 1) / PER_LINE);
const topOf = (line: number): number => line * LINE + Math.floor(line / 5) * LABEL;
const lineAtTop = (y: number): number => {
    const block = 5 * LINE + LABEL;

    return Math.max(0, Math.floor(y / block) * 5 + Math.min(4, Math.floor((y % block) / LINE)));
};
const range = (from: number, to: number): number[] =>
    Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
const within = (pos: number, span: Span | null | undefined): boolean =>
    Boolean(span && covers(span, [pos, pos]));

/**
 * - `past`: before what is being typed. `known`: before it, but in the same section.
 * - `fixed`: typed after a slip. `shown`: to be copied. `peeked`: shown as help.
 * - `slot`: still to come. `ahead`: typed, but not checked yet.
 */
type Look = "past" | "known" | "typed" | "fixed" | "shown" | "peeked" | "slot" | "ahead" | "";

interface TapeProps {
    session: Session;
    pi: PiDigits;
    wrong: number | null;
    /** A group the player peeks at. */
    peeked?: Span | null;
    /** How many of the last digits are lit. */
    trail?: number;
}

/** Modes whose digits all have their place before they are typed. */
const STEPWISE: ReadonlySet<Mode> = new Set(["learn", "checkpoint", "review", "sequence"]);

/** Where the digits that belong together start: the section in a lesson, otherwise what is typed. */
function startOf(session: Session): number {
    const first = session.groups?.[0]?.[0];

    return session.mode === "learn" && stepOf(session).kind !== "warmup" && first !== undefined
        ? first
        : session.from;
}

/** The digits being typed and those before them. Laid out anew when what is asked for is somewhere else. */
export function Tape(props: TapeProps) {
    const start = createMemo(() => startOf(props.session));

    return (
        <Show when={start()} keyed>
            {(from) => <Lines {...props} start={from} />}
        </Show>
    );
}

function Lines(props: TapeProps & { start: number }) {
    let tape!: HTMLDivElement;
    let roll!: HTMLDivElement;
    let mark!: HTMLElement;
    const [height, setHeight] = createSignal(0);
    /** How far the lines are scrolled, where they can be. */
    const [seen, setSeen] = createSignal(0);
    /** The player scrolled up to look at what is already typed. */
    const [isBack, setBack] = createSignal(false);
    /** The tape was touched since the last key. If not, what still scrolls is the rest of an earlier flick. */
    let isHeld = false;
    const { mode } = props.session;
    const wearing = useContext(Wearing);
    /** Ten digits and the ten that follow, in the middle of a line of their own. */
    const isShort = isPrompt(props.session);
    const origin = isShort ? props.start - PROMPT - 1 : 0;
    const lineAt = (pos: number): number => lineOf(pos - origin);
    const hasSlots = STEPWISE.has(mode);
    /** Everything typed can be looked at again; the next key goes back to where it is typed. */
    const scrolls = !hasSlots;
    const session = () => props.session;
    const next = () => Math.min(cursorOf(session()), props.pi.length);
    const ahead = (pos: number) => session().pending[pos - session().reached - 1]?.digit;
    // The caret stays on the last digit when everything is typed.
    const caret = () => Math.min(next(), session().to ?? next());
    const current = createMemo(() => lineAt(caret()));
    // The same place can be asked for again, and then only this time matters.
    const slips = createMemo(() => new Set(isShort ? session().missed : session().slips));
    const startLine = lineAt(props.start);
    /** In a lesson the line being typed keeps its height. */
    const rollTo = () => height() * 0.52 - LINE / 2 - topOf(current());

    /** Where the line being typed is seen. */
    const lineTop = () =>
        Math.max(
            ABOVE,
            Math.min(
                Math.round(FIRST_AT * height() - LINE / 2) + topOf(current()) - topOf(startLine),
                Math.round(LOWEST_AT * height() - LINE / 2),
            ),
        );
    /** Above the very first line. It goes before anything scrolls, so scrolling back ends right at that line. */
    const room = createMemo(() => Math.max(ABOVE, lineTop() - topOf(current())));
    /** How far to scroll for the line being typed, which is also as far as it goes. */
    const target = createMemo(() => (scrolls ? room() + topOf(current()) - lineTop() : 0));
    let roomBefore = 0;

    const lines = createMemo(() => {
        const last = session().to;

        if (scrolls) {
            const spare = SPARE * height();

            return range(
                lineAtTop(Math.max(0, seen() - room() - spare)),
                Math.min(
                    lineAtTop(seen() - room() + height() + spare),
                    Math.max(current(), lineAt(session().reached + session().pending.length)) + 1,
                ),
            );
        }

        return range(
            Math.max(0, startLine - 1, current() - KEPT),
            last === null ? current() + 1 : lineAt(Math.max(last, props.start)),
        );
    });

    const lookAt = (pos: number): Look => {
        const { from, to, reached, hint } = session();

        if (pos < from) {
            return pos < props.start && !isShort ? "past" : "known";
        }

        if (pos <= reached) {
            return mode !== "learn" && slips().has(pos) ? "fixed" : "typed";
        }

        if ((to !== null && pos > to) || (pos === reached + 1 && props.wrong !== null)) {
            return "";
        }

        if (within(pos, props.peeked)) {
            return "peeked";
        }

        if (ahead(pos) !== undefined) {
            return "ahead";
        }

        if (stepOf(session()).kind === "copy") {
            return "shown";
        }

        return within(pos, hint) ? "peeked" : hasSlots ? "slot" : "";
    };

    /** How bright a digit is, from 1 for the last one typed down to 0 at the end of the trail. */
    const lit = (pos: number): number => {
        const [behind, trail] = [session().reached - pos, props.trail ?? 0];

        return behind >= 0 && behind < trail ? 1 - behind / trail : 0;
    };

    /** Light that goes out keeps its length while it does. */
    const long = createMemo((last: number) => props.trail || last, 0);

    /** What a finished line above looks like, if all its digits are alike. Then it needs none of its own for each. */
    const restOf = (line: number): Look | null => {
        if (!scrolls || line >= current() - 1) {
            return null;
        }

        const first = line * PER_LINE + 1;
        const look = lookAt(first);

        return look !== "fixed" && range(first, first + PER_LINE - 1).every((pos) => lookAt(pos) === look)
            ? look
            : null;
    };

    const follow = (glides: boolean): void => {
        const from = new DOMMatrix(getComputedStyle(roll).transform).m42 + roomBefore - tape.scrollTop;
        const most = SPARE * height();
        const by = Math.max(-most, Math.min(most, from + target() - room()));

        roomBefore = room();

        isHeld = false;
        // Without this a flick that is still going would carry on from here.
        tape.style.overflowY = "hidden";
        tape.scrollTop = target();
        tape.style.overflowY = "";
        setSeen(target());
        setBack(false);

        if (glides && by !== 0 && !isCalm()) {
            roll.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], {
                duration: 360,
                easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
            });
        }
    };
    const column = () => (caret() - origin - 1) % PER_LINE;
    const place = () =>
        `translate(calc(${column()} * var(--digit) + ${column() > 9 ? 1 : 0} * var(--gap)), ${topOf(current())}px)`;

    if (scrolls) {
        createEffect(
            on([target, room, height], ([, , now], before) => {
                if (before?.[2] === now || !isBack()) {
                    follow(before?.[2] === now);
                }
            }),
        );

        whenChanged(
            // Runway only checks later, so there a key is one more digit ahead.
            () => `${session().lastKeyAt} ${session().pending.length}`,
            () => {
                if (isBack()) {
                    follow(true);
                }
            },
        );
    }

    onMount(() => {
        const watcher = new ResizeObserver(() => setHeight(tape.clientHeight));
        watcher.observe(tape);
        onCleanup(() => watcher.disconnect());

        if (session().step > 0) {
            comeIn(tape, 0, "translateX(24px)", 240);
        }
    });

    whenChanged(
        () => session().slips.length,
        (now, before = 0) => {
            if (now > before && !isCalm()) {
                mark.animate(
                    [0, -4, 3, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
                    { duration: 220 },
                );
            }
        },
    );

    return (
        <div
            ref={tape}
            class={styles.tape}
            data-scrolls={scrolls || undefined}
            data-back={isBack() || undefined}
            style={
                scrolls
                    ? {
                          "--fade": `${isBack() ? (seen() > ABOVE ? 28 : 0) : Math.max(0, Math.round(0.8 * lineTop()))}px`,
                      }
                    : {}
            }
            onPointerDown={() => {
                isHeld = true;
            }}
            onWheel={() => {
                isHeld = true;
            }}
            tabIndex={scrolls ? -1 : undefined}
            onScroll={() => {
                const top = tape.scrollTop;

                if (!isHeld && Math.abs(top - target()) > 1) {
                    tape.scrollTop = target();
                    return;
                }

                batch(() => {
                    setSeen(top);
                    setBack(top < target() - 4);
                });
            }}
            data-short={isShort || undefined}
            data-lit={Boolean(props.trail) || undefined}
            data-neon={wearing().digits === "digits-neon" || undefined}
            data-done={(session().reached === session().to && session().endedAt === null) || undefined}
            aria-hidden="true"
        >
            <div
                ref={roll}
                class={styles.roll}
                data-still={height() === 0 || undefined}
                style={
                    scrolls
                        ? { top: `${room()}px`, height: `${target() + height() - room()}px` }
                        : { transform: `translateY(${Math.round(rollTo())}px)` }
                }
            >
                <For each={lines()}>
                    {(line) => (
                        <Line
                            line={line}
                            origin={origin}
                            pi={props.pi}
                            lookAt={lookAt}
                            ahead={ahead}
                            lit={lit}
                            glow={
                                long() > 0 && line >= current() - 1
                                    ? { at: session().reached - origin - line * PER_LINE, long: long() }
                                    : null
                            }
                            rest={restOf(line)}
                            passed={session().reached >= line * PER_LINE}
                        />
                    )}
                </For>
                <div
                    class={styles.caret}
                    data-caret=""
                    style={{ transform: place() }}
                    data-start={column() === 0 || undefined}
                    data-gone={
                        next() !== caret() ||
                        (session().endedAt !== null && props.wrong === null) ||
                        undefined
                    }
                >
                    <b ref={mark}>
                        <Show when={props.wrong !== null}>
                            <Written digits={String(props.wrong)} />
                        </Show>
                    </b>
                </div>
            </div>
        </div>
    );
}

interface LineProps {
    line: number;
    /** Digits before the first line. */
    origin: number;
    pi: PiDigits;
    passed: boolean;
    rest: Look | null;
    lookAt: (pos: number) => Look;
    /** The digit typed ahead at a place. */
    ahead: (pos: number) => number | undefined;
    lit: (pos: number) => number;
    /** The light behind the digits: the place in this line where it ends, which can be before or after it, and its length. */
    glow: { at: number; long: number } | null;
}

function Line(props: LineProps) {
    const first = props.origin + props.line * PER_LINE + 1;
    const rest = createMemo(() => props.rest);

    return (
        <div class={styles.line} style={{ top: `${topOf(props.line)}px` }}>
            <Show when={props.glow}>
                {(glow) => (
                    <u class={styles.glow}>
                        <u
                            style={{
                                "--at": glow().at,
                                "--gaps": glow().at > 10 ? 1 : 0,
                                "--long": glow().long,
                            }}
                        />
                    </u>
                )}
            </Show>
            <Show when={first === 1}>
                <em>3.</em>
            </Show>
            <Show when={props.line > 0 && props.line % 5 === 0}>
                <small data-passed={props.passed || undefined}>{count(props.line * PER_LINE)}</small>
            </Show>
            {[0, 10].map((ten) => (
                <Show
                    when={rest()}
                    fallback={
                        <span>
                            {range(first + ten, first + ten + 9).map((pos) => (
                                <Digit
                                    pos={pos}
                                    pi={props.pi}
                                    look={props.lookAt(pos)}
                                    ahead={props.ahead(pos)}
                                    lit={props.lit(pos)}
                                />
                            ))}
                        </span>
                    }
                >
                    {(look) => (
                        <span class={styles.ten} data-look={look() === "typed" ? undefined : look()}>
                            <Written digits={props.pi.slice(first + ten, first + ten + 9)} />
                        </span>
                    )}
                </Show>
            ))}
        </div>
    );
}

function Digit(props: { pos: number; pi: PiDigits; look: Look; ahead: number | undefined; lit: number }) {
    const look = createMemo(() => props.look);
    const isBlank = () => look() === "" || look() === "slot" || props.pos > props.pi.length;

    return (
        <i data-pos={props.pos} data-look={look() || undefined} style={{ "--near": props.lit || undefined }}>
            <Show when={!isBlank()}>
                <Written digits={String(look() === "ahead" ? props.ahead : props.pi.at(props.pos))} />
            </Show>
        </i>
    );
}

/** Digits in the font, or in the look the player bought. */
function Written(props: { digits: string }) {
    const wearing = useContext(Wearing);

    return (
        <Show when={wearing().digits} fallback={props.digits}>
            {(look) => <Glyphs look={look()} digits={props.digits} />}
        </Show>
    );
}
