import {
    covers,
    cursorOf,
    isPrompt,
    isRanked,
    type Mode,
    type PiDigits,
    PROMPT,
    type Session,
    type Span,
    stepOf,
} from "@spidrun/core";
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";

import { isDesign } from "../../dev/designs";
import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import styles from "./Tape.module.scss";

/** Twenty digits to a line, so a hundred is always five. */
const PER_LINE = 20;
const LINE = 42;
/** Extra room above each new hundred for its label. */
const LABEL = 30;
/** Lines kept above the one being typed; older ones have long faded out. */
const KEPT = 12;

const lineOf = (pos: number): number => Math.floor((pos - 1) / PER_LINE);
const topOf = (line: number): number => line * LINE + Math.floor(line / 5) * LABEL;
const range = (from: number, to: number): number[] =>
    Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
const within = (pos: number, span: Span | null | undefined): boolean =>
    Boolean(span && covers(span, [pos, pos]));

/**
 * - `past`: before what is being typed. `known`: before it, but in the same section.
 * - `fixed`: typed after a slip. `shown`: to be copied. `peeked`: shown as help. `mended`: what the slip should have been.
 * - `slot`: still to come. `ahead`: typed, but not checked yet.
 */
type Look = "past" | "known" | "typed" | "fixed" | "shown" | "peeked" | "mended" | "slot" | "ahead" | "";

interface TapeProps {
    session: Session;
    pi: PiDigits;
    wrong: number | null;
    /** A group the player peeks at. */
    peeked?: Span | null;
    /** The digit that broke a perfect pass. */
    mended?: number | null;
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
    let mark!: HTMLElement;
    const [height, setHeight] = createSignal(0);
    const { mode } = props.session;
    /** Ten digits and the ten that follow, in the middle of a line of their own. */
    const isShort = isPrompt(props.session);
    const origin = isShort ? props.start - PROMPT - 1 : 0;
    const lineAt = (pos: number): number => lineOf(pos - origin);
    const isPage = () => mode === "pass" && !(__DEV_UI__ && !isDesign("pass", "lines"));
    const hasSlots = () => isPage() || STEPWISE.has(mode);
    const session = () => props.session;
    const next = () => Math.min(cursorOf(session()), props.pi.length);
    const ahead = (pos: number) => session().pending[pos - session().reached - 1]?.digit;
    // The caret stays on the last digit when everything is typed.
    const caret = () => Math.min(next(), session().to ?? next());
    const current = createMemo(() => lineAt(caret()));
    // The same place can be asked for again, and then only this time matters.
    const slips = createMemo(() => new Set(isShort ? session().missed : session().slips));
    const top = Math.max(0, lineAt(props.start) - (isRanked(mode) || mode === "place" ? KEPT : 1));
    const lines = createMemo(() => {
        const last = session().to;

        return range(
            Math.max(top, current() - KEPT),
            hasSlots() && last !== null
                ? lineAt(Math.max(last, props.start))
                : Math.max(current(), lineAt(session().reached + session().pending.length)) + 1,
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

        if (pos === props.mended) {
            return "mended";
        }

        if ((to !== null && pos > to) || (pos === reached + 1 && props.wrong !== null)) {
            return "";
        }

        if (ahead(pos) !== undefined) {
            return "ahead";
        }

        if (stepOf(session()).kind === "copy") {
            return "shown";
        }

        return within(pos, props.peeked) || within(pos, hint) ? "peeked" : hasSlots() ? "slot" : "";
    };

    /** Five lines stay where they are in a perfect pass; elsewhere the line being typed keeps its height. */
    const rollTo = () =>
        isPage()
            ? Math.max(38, (height() - 5 * LINE) / 2 + 12) - topOf(lineAt(props.start))
            : height() * (hasSlots() ? 0.52 : 0.7) - LINE / 2 - topOf(current());
    const column = () => (caret() - origin - 1) % PER_LINE;
    const place = () =>
        `translate(calc(${column()} * var(--digit) + ${column() > 9 ? 1 : 0} * var(--gap)), ${topOf(current())}px)`;

    onMount(() => {
        const watcher = new ResizeObserver(() => setHeight(tape.clientHeight));
        watcher.observe(tape);
        onCleanup(() => watcher.disconnect());

        if (session().step > 0) {
            comeIn(tape, 0, "translateX(24px)", 240);
        }
    });

    createEffect(
        on(
            () => session().slips.length,
            (now, before = 0) => {
                if (now > before && !isCalm()) {
                    mark.animate(
                        [0, -4, 3, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
                        { duration: 220 },
                    );
                }
            },
            { defer: true },
        ),
    );

    return (
        <div
            ref={tape}
            class={styles.tape}
            data-page={isPage() || undefined}
            data-short={isShort || undefined}
            data-done={(session().reached === session().to && session().endedAt === null) || undefined}
            aria-hidden="true"
        >
            <div
                class={styles.roll}
                data-still={height() === 0 || undefined}
                style={{ transform: `translateY(${Math.round(rollTo())}px)` }}
            >
                <For each={lines()}>
                    {(line) => (
                        <Line
                            line={line}
                            origin={origin}
                            pi={props.pi}
                            lookAt={lookAt}
                            ahead={ahead}
                            passed={session().reached >= line * PER_LINE}
                        />
                    )}
                </For>
                <div
                    class={styles.caret}
                    data-caret=""
                    style={{ transform: place() }}
                    data-start={column() === 0 || undefined}
                    data-gone={next() !== caret() || session().endedAt !== null || undefined}
                >
                    <b ref={mark}>{props.wrong}</b>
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
    lookAt: (pos: number) => Look;
    /** The digit typed ahead at a place. */
    ahead: (pos: number) => number | undefined;
}

function Line(props: LineProps) {
    const first = props.origin + props.line * PER_LINE + 1;

    return (
        <div class={styles.line} style={{ top: `${topOf(props.line)}px` }}>
            <Show when={first === 1}>
                <em>3.</em>
            </Show>
            <Show when={props.line > 0 && props.line % 5 === 0}>
                <small data-passed={props.passed || undefined}>{count(props.line * PER_LINE)}</small>
            </Show>
            {[0, 10].map((ten) => (
                <span>
                    {range(first + ten, first + ten + 9).map((pos) => (
                        <Digit pos={pos} pi={props.pi} look={props.lookAt(pos)} ahead={props.ahead(pos)} />
                    ))}
                </span>
            ))}
        </div>
    );
}

function Digit(props: { pos: number; pi: PiDigits; look: Look; ahead: number | undefined }) {
    const look = createMemo(() => props.look);
    const isBlank = () => look() === "" || look() === "slot" || props.pos > props.pi.length;

    return (
        <i data-pos={props.pos} data-look={look() || undefined}>
            {isBlank() ? "" : look() === "ahead" ? props.ahead : props.pi.at(props.pos)}
        </i>
    );
}
