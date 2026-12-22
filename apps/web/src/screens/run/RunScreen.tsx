import {
    type Activity,
    CHUNK,
    chunkOf,
    covers,
    type KeyEffect,
    type PiDigits,
    type Plans,
    type Session,
    type Span,
} from "@spidrun/core";
import { createMemo, createSignal, onCleanup, onMount, Show } from "solid-js";

import type { Outcome } from "../../account/account";
import { isDesign } from "../../dev/designs";
import { LitUp } from "../../dev/designs/LitUp";
import { PassMeter } from "../../dev/designs/PassMeter";
import { count, duration, pace } from "../../lib/format";
import { CloseIcon } from "../../ui/icons";
import { partsOf } from "../learn/Node";
import type { GuideProps } from "./Guide";
import { Hearts } from "./Hearts";
import { useRewind } from "./held";
import { Keypad } from "./Keypad";
import { LeaveSheet } from "./LeaveSheet";
import { PeekButton } from "./PeekButton";
import { usePeek } from "./peeking";
import styles from "./RunScreen.module.scss";
import { Slipped } from "./Slipped";
import { Tape } from "./Tape";
import { useTyping } from "./typing";

/** Digits in a row without a slip from which the count glows, a little more each time. */
const GLOWS = [25, 50, 100];
/** Pace means nothing before this. */
const PACE_AFTER = 2000;

interface RunScreenProps {
    session: Session;
    pi: PiDigits;
    now: () => number;
    plans: Plans;
    /** The furthest try at this perfect pass so far. */
    furthest: number;
    /** A perfect pass that slipped, which stays here instead of going to a result. */
    slipped: Outcome | null;
    /** The session is over and what follows is about to take its place. */
    leaving: boolean;
    /** Passed, and waiting for Continue before the medal. */
    lit: boolean;
    onDigit: (digit: number) => KeyEffect;
    onEnd: () => void;
    onPeek: () => void;
    onStart: (activity: Activity) => void;
    onClose: () => void;
    onLit: () => void;
}

/** Everything typed in one go: ranked runs, practice, the perfect pass and showing what you know. */
export function RunScreen(props: RunScreenProps) {
    const typing = useTyping(props);
    const peeking = usePeek(props);
    const view = useRewind(() => props.session);
    const [passed, setPassed] = createSignal(0);
    const mode = () => props.session.mode;
    const typed = () => view().reached - view().from + 1;
    const inRow = () => view().reached - (view().slips.at(-1) ?? view().from) + 1;
    const glow = createMemo(() => GLOWS.filter((digits) => inRow() >= digits).length);
    const missing = () => (props.slipped ? props.session.reached + 1 : null);

    const broken = createMemo((): Span | null => {
        const at = missing();

        return at === null
            ? null
            : (props.session.groups?.find((group) => covers(group, [at, at])) ?? [at, at]);
    });

    const guide = createMemo((): GuideProps | null => {
        const group = peeking.group();

        return (
            group && {
                digits: props.pi.slice(...group),
                at: view().reached + 1 - group[0],
                walks: peeking.times(),
            }
        );
    });

    const tick = (): void => {
        const { startedAt, endedAt } = props.session;

        setPassed(startedAt === null ? 0 : (endedAt ?? props.now()) - startedAt);
    };

    onMount(() => {
        const timer = setInterval(tick, 200);
        onCleanup(() => clearInterval(timer));
    });

    return (
        <main class={styles.run} data-leaving={props.leaving || undefined}>
            <header class={styles.bar} data-peek={mode() === "practice" || undefined}>
                <button
                    type="button"
                    class={styles.close}
                    aria-label="Leave"
                    onClick={() => (props.slipped ? props.onClose() : typing.leave())}
                >
                    <CloseIcon />
                </button>
                <Show when={!(__DEV_UI__ && mode() === "pass" && isDesign("pass", "ring"))}>
                    <output class={styles.count} aria-live="off">
                        <b data-glow={glow()}>{count(typed())}</b>
                        <span>{view().to !== null ? `of ${CHUNK}` : typed() === 1 ? "digit" : "digits"}</span>
                    </output>
                </Show>
                <Show when={mode() === "ranked" || mode() === "practice"}>
                    <div class={styles.pace}>
                        <time>{duration(passed())}</time>
                        <Show when={passed() > PACE_AFTER}>
                            <span>{pace(typed(), passed())}/s</span>
                        </Show>
                    </div>
                </Show>
                <Show when={mode() === "pass" && props.furthest > 0}>
                    <p class={styles.pace}>Best {props.furthest}</p>
                </Show>
                <Show when={mode() === "place"}>
                    <button type="button" class={styles.done} onClick={() => props.onEnd()}>
                        Done
                    </button>
                </Show>
                <Show when={props.session.lives !== null && mode() !== "pass"}>
                    <Hearts left={props.session.lives ?? 0} />
                </Show>
                <Show when={mode() === "practice"}>
                    <PeekButton disabled={props.session.endedAt !== null} onPress={peeking.peek} />
                </Show>
            </header>
            <Show when={mode() === "place"}>
                <div class={styles.goal}>
                    <div>
                        <i style={{ transform: `scaleX(${(typed() % CHUNK) / CHUNK})` }} />
                    </div>
                    <p>
                        <b>{CHUNK - (typed() % CHUNK)}</b> to go for chunk {count(chunkOf(typed() + 1))}
                    </p>
                </div>
            </Show>
            {__DEV_UI__ && (
                <Show when={mode() === "pass"}>
                    <PassMeter
                        sections={partsOf(props.plans, chunkOf(props.session.from), () => 0).map(
                            ({ digits }) => digits,
                        )}
                        typed={typed()}
                        whole={props.session.complete}
                    />
                </Show>
            )}
            <Tape
                session={view()}
                pi={props.pi}
                wrong={typing.wrong()}
                peeked={broken() ?? peeking.group()}
                mended={missing()}
            />
            <div class={styles.hold} data-over={props.slipped !== null || props.lit || undefined}>
                <Keypad down={typing.down()} wrong={typing.wrong()} guide={guide()} onDigit={typing.type} />
                <Slipped
                    outcome={props.slipped}
                    typed={typing.wrong()}
                    pi={props.pi}
                    onAgain={() => props.onStart({ mode: "pass", chunk: chunkOf(props.session.from) })}
                    onMend={(position) => props.onStart({ mode: "mend", position })}
                    onClose={props.onClose}
                />
                {__DEV_UI__ && (
                    <Show when={props.lit}>
                        <LitUp chunk={chunkOf(props.session.from)} onDone={props.onLit} />
                    </Show>
                )}
            </div>
            <LeaveSheet
                mode={mode()}
                open={typing.asking() && !props.leaving}
                onStay={typing.stay}
                onLeave={props.onEnd}
            />
        </main>
    );
}
