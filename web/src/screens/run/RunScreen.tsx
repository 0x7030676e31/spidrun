import {
    type Activity,
    type Challenge,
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
import { showsGoal, showsTime } from "../../lib/settings";
import { partsOf } from "../learn/Node";
import type { GuideProps } from "./Guide";
import { Hearts } from "./Hearts";
import { useRewind } from "./held";
import { Keypad } from "./Keypad";
import { LeaveSheet } from "./LeaveSheet";
import { PeekButton } from "./PeekButton";
import { usePeek } from "./peeking";
import { Reached } from "./Reached";
import { RunHeader } from "./RunHeader";
import { RunMeter } from "./RunMeter";
import styles from "./RunScreen.module.scss";
import { Slipped } from "./Slipped";
import { Tape } from "./Tape";
import { useTyping } from "./typing";

/** From here on the time left turns red. */
const LOW = 0.35;
interface RunScreenProps {
    session: Session;
    pi: PiDigits;
    now: () => number;
    plans: Plans;
    /** The player's own, in digits. */
    goal: number;
    /** The friend's run this one is meant to beat. */
    dare: Challenge | null;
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
    const aim = () =>
        props.dare?.digits ?? view().aim ?? (mode() === "ranked" && showsGoal() ? props.goal : undefined);
    const isBare = () => __DEV_UI__ && mode() === "pass" && isDesign("pass", "ring");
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
            <RunHeader
                session={view()}
                typed={typed()}
                furthest={props.furthest}
                bare={isBare()}
                onLeave={() => (props.slipped ? props.onClose() : typing.leave())}
            >
                <Show when={props.session.lives !== null && mode() !== "pass" && mode() !== "mercy"}>
                    <Hearts left={props.session.lives ?? 0} />
                </Show>
                <Show when={mode() === "practice"}>
                    <PeekButton disabled={props.session.endedAt !== null} onPress={peeking.peek} />
                </Show>
            </RunHeader>
            <Show when={mode() !== "pass"}>
                <RunMeter
                    session={view()}
                    typed={typed()}
                    aim={aim()}
                    dare={props.dare}
                    passed={showsTime() && mode() !== "place" ? passed() : null}
                    low={isLow()}
                    now={props.now}
                    onDone={finish}
                />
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
