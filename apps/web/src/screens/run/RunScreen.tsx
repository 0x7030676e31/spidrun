import {
    type Activity,
    CHUNK,
    chunkOf,
    covers,
    cursorOf,
    type KeyEffect,
    type PiDigits,
    type Plans,
    reserveAt,
    type Session,
    type Span,
    waits,
} from "@spidrun/core";
import { createMemo, createSignal, onCleanup, onMount, Show } from "solid-js";

import type { Outcome } from "../../account/account";
import { isDesign } from "../../dev/designs";
import { LitUp } from "../../dev/designs/LitUp";
import { PassMeter } from "../../dev/designs/PassMeter";
import { count, duration, pace } from "../../lib/format";
import { showsGoal, showsTime } from "../../lib/settings";
import { CloseIcon } from "../../ui/icons";
import { partsOf } from "../learn/Node";
import { GoalLine } from "./GoalLine";
import type { GuideProps } from "./Guide";
import { Hearts } from "./Hearts";
import { useRewind } from "./held";
import { Keypad } from "./Keypad";
import { LeaveSheet } from "./LeaveSheet";
import { PeekButton } from "./PeekButton";
import { usePeek } from "./peeking";
import { Reached } from "./Reached";
import { Reserve } from "./Reserve";
import styles from "./RunScreen.module.scss";
import { Slipped } from "./Slipped";
import { Tape } from "./Tape";
import { useTyping } from "./typing";

/** Digits in a row without a slip from which the count glows, a little more each time. */
const GLOWS = [25, 50, 100];
/** Pace means nothing before this. */
const PACE_AFTER = 2000;
/** From here on the time left turns red. */
const LOW = 0.35;
/** Numbers from here on are set smaller where there is little room. */
const LONG = 10_000;

interface RunScreenProps {
    session: Session;
    pi: PiDigits;
    now: () => number;
    plans: Plans;
    /** The player's own, in digits. */
    goal: number;
    /** The furthest try at this perfect pass so far. */
    furthest: number;
    /** A perfect pass that slipped, which stays here instead of going to a result. */
    slipped: Outcome | null;
    /** The session is over and what follows is about to take its place. */
    leaving: boolean;
    /** Passed, and waiting for Continue before the medal. */
    lit: boolean;
    onDigit: (digit: number) => KeyEffect;
    onCheck: () => KeyEffect;
    onTakeBack: () => void;
    onEnd: () => void;
    onPeek: () => void;
    /** Past the goal that was just reached. */
    onCarryOn: () => void;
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
    const [isLow, setLow] = createSignal(false);
    const mode = () => props.session.mode;
    const typed = () => view().reached - view().from + 1;
    /** The big number is where in pi the player is, so what is typed here is said under it. */
    const under = (): string =>
        mode() === "pass"
            ? `of ${CHUNK}`
            : view().from > 1
              ? `${count(typed())} typed`
              : typed() === 1
                ? "digit"
                : "digits";
    const inRow = () => view().reached - (view().slips.at(-1) ?? view().from) + 1;
    const glow = createMemo(() => GLOWS.filter((digits) => inRow() >= digits).length);
    const aim = () => view().aim ?? (mode() === "ranked" && showsGoal() ? props.goal : undefined);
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
                at: cursorOf(view()) - group[0],
                walks: peeking.times(),
            }
        );
    });

    /** Done says that what was typed ahead is meant to count. */
    const finish = (): void => {
        props.onCheck();
        props.onEnd();
    };

    const tick = (): void => {
        const { startedAt, endedAt, lastKeyAt } = props.session;
        const now = endedAt ?? (waits(props.session) ? lastKeyAt : null) ?? props.now();

        setPassed(startedAt === null ? 0 : now - startedAt);
        setLow((reserveAt(props.session, now) ?? 1) < LOW);
    };

    onMount(() => {
        const timer = setInterval(tick, 200);
        onCleanup(() => clearInterval(timer));
    });

    return (
        <main
            class={styles.run}
            data-leaving={props.leaving || undefined}
            data-mercy={mode() === "mercy" || undefined}
        >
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
                        <b data-glow={glow()} data-long={view().reached >= LONG || undefined}>
                            {count(mode() === "pass" ? typed() : view().reached)}
                        </b>
                        <span>{under()}</span>
                    </output>
                </Show>
                <Show when={showsTime() && ["ranked", "mercy", "practice"].includes(mode())}>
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
                    <button type="button" class={styles.done} onClick={finish}>
                        Done
                    </button>
                </Show>
                <Show when={props.session.lives !== null && mode() !== "pass" && mode() !== "mercy"}>
                    <Hearts left={props.session.lives ?? 0} />
                </Show>
                <Show when={mode() === "practice"}>
                    <PeekButton disabled={props.session.endedAt !== null} onPress={peeking.peek} />
                </Show>
            </header>
            <Show when={mode() === "mercy"}>
                <Reserve session={props.session} now={props.now} low={isLow()} />
            </Show>
            <Show when={mode() === "place" || aim() !== undefined}>
                <GoalLine session={view()} aim={aim()} />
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
            <div
                class={styles.hold}
                data-over={waits(props.session) ? "late" : props.slipped !== null || props.lit || undefined}
            >
                <Keypad
                    down={typing.down()}
                    wrong={typing.wrong()}
                    guide={guide()}
                    onDigit={typing.type}
                    onTool={typing.use}
                />
                <Reached session={props.session} onCarryOn={props.onCarryOn} onFinish={props.onEnd} />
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
                unchecked={props.session.pending.length > 0}
                onStay={typing.stay}
                onLeave={props.onEnd}
            />
        </main>
    );
}
