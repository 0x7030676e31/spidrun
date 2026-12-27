import {
    type Challenge,
    chunkOf,
    cursorOf,
    type KeyEffect,
    type PiDigits,
    type Plans,
    reserveAt,
    type Session,
    waits,
} from "@spidrun/core";
import { createMemo, createSignal, onCleanup, onMount, Show } from "solid-js";

import { showsGoal, showsTime } from "../../lib/settings";
import { partsOf } from "../learn/Node";
import type { GuideProps } from "./Guide";
import { Hearts } from "./Hearts";
import { Keypad } from "./Keypad";
import { LeaveSheet } from "./LeaveSheet";
import { lightOf } from "./light";
import { PassMeter } from "./PassMeter";
import { PeekButton } from "./PeekButton";
import { usePeek } from "./peeking";
import { Reached } from "./Reached";
import { RunHeader } from "./RunHeader";
import { RunMeter } from "./RunMeter";
import styles from "./RunScreen.module.scss";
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
    /** The session is over and what follows is about to take its place. */
    leaving: boolean;
    onDigit: (digit: number) => KeyEffect;
    onCheck: () => KeyEffect;
    onTakeBack: () => void;
    onEnd: () => void;
    onPeek: () => void;
    /** Past the goal that was just reached. */
    onCarryOn: () => void;
}

/** Everything typed in one go: ranked runs, practice, the perfect pass and showing what you know. */
export function RunScreen(props: RunScreenProps) {
    const typing = useTyping(props);
    const peeking = usePeek(props);
    /** What helps takes the place of what was wrong. */
    const peek = (): void => {
        typing.forget();
        peeking.peek();
    };
    const [passed, setPassed] = createSignal(0);
    const [isLow, setLow] = createSignal(false);
    const mode = () => props.session.mode;
    const typed = () => props.session.reached - props.session.from + 1;
    const aim = () => props.dare?.digits ?? props.session.aim ?? undefined;

    const light = createMemo(() => lightOf(props.session));
    /** Light that goes out keeps its color while it does. */
    const color = createMemo((last: number) => light().step || last, 1);

    const guide = createMemo((): GuideProps | null => {
        const group = peeking.group();

        return (
            group && {
                digits: props.pi.slice(...group),
                at: cursorOf(props.session) - group[0],
                walks: peeking.times(),
            }
        );
    });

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
            data-light={color()}
        >
            <RunHeader
                session={props.session}
                typed={typed()}
                furthest={props.furthest}
                light={light()}
                onLeave={typing.leave}
            >
                <Show when={props.session.lives !== null && mode() !== "pass" && mode() !== "mercy"}>
                    <Hearts left={props.session.lives ?? 0} />
                </Show>
                <Show when={mode() === "practice"}>
                    <PeekButton disabled={props.session.endedAt !== null} onPress={peek} />
                </Show>
            </RunHeader>
            <Show
                when={mode() !== "pass"}
                fallback={
                    <PassMeter
                        sections={partsOf(props.plans, chunkOf(props.session.from), () => 0).map(
                            ({ digits }) => digits,
                        )}
                        typed={typed()}
                    />
                }
            >
                <RunMeter
                    session={props.session}
                    typed={typed()}
                    aim={aim()}
                    goal={mode() === "ranked" && showsGoal() ? props.goal : undefined}
                    dare={props.dare}
                    passed={showsTime() ? passed() : null}
                    low={isLow()}
                    now={props.now}
                />
            </Show>
            <Tape
                session={props.session}
                pi={props.pi}
                wrong={typing.wrong()}
                peeked={peeking.group()}
                trail={light().trail}
            />
            <div class={styles.hold} data-over={waits(props.session) ? "late" : undefined}>
                <Keypad
                    down={typing.down()}
                    wrong={typing.wrong()}
                    guide={guide()}
                    onDigit={typing.type}
                    onTool={typing.use}
                />
                <Reached session={props.session} onCarryOn={props.onCarryOn} onFinish={props.onEnd} />
            </div>
            <LeaveSheet
                mode={mode()}
                open={typing.asking() && !props.leaving}
                unchecked={props.session.pending.length > 0}
                reached={props.session.reached}
                onStay={typing.stay}
                onLeave={props.onEnd}
            />
        </main>
    );
}
