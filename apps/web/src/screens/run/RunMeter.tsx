import { CHUNK, chunkOf, type Session } from "@spidrun/core";
import { type JSX, Show } from "solid-js";

import { count, duration, pace } from "../../lib/format";
import { TickIcon } from "../../ui/icons";
import { Reserve } from "./Reserve";
import styles from "./RunMeter.module.scss";

/** Pace means nothing before this. */
const PACE_AFTER = 2000;

interface RunMeterProps {
    session: Session;
    typed: number;
    /** The digit to reach, if there is one. */
    aim: number | undefined;
    /** How long it has been going, in ms, or null when that isn't shown. */
    passed: number | null;
    /** Little of No Mercy's time is left. */
    low: boolean;
    now: () => number;
    /** While showing what you know: that was all. */
    onDone: () => void;
}

/**
 * Under the header: one bar and one row of numbers. Which ones there are depends on the mode and the settings,
 * so nothing comes, goes or moves while typing.
 */
export function RunMeter(props: RunMeterProps) {
    const mode = () => props.session.mode;
    const isPlace = () => mode() === "place";
    const passed = () => props.passed ?? 0;
    const left = () => (props.aim ?? 0) - props.session.reached;
    const nextHundred = () => CHUNK - (props.typed % CHUNK);
    const share = () =>
        isPlace()
            ? 1 - nextHundred() / CHUNK
            : Math.min(1, props.typed / ((props.aim ?? 0) - props.session.from + 1));

    return (
        <div class={styles.meter}>
            <Show when={mode() === "mercy"}>
                <Reserve session={props.session} now={props.now} low={props.low} />
            </Show>
            <Show when={isPlace() || props.aim !== undefined}>
                <div class={styles.bar} data-full={isPlace() || left() <= 0 || undefined}>
                    <i style={{ transform: `translateX(${100 * (share() - 1)}%)` }} />
                </div>
            </Show>
            <Show when={isPlace() || props.passed !== null || props.aim !== undefined}>
                <div class={styles.cells}>
                    <Show when={props.passed !== null}>
                        <Cell value={duration(passed())} label="time" />
                        <Cell
                            value={passed() > PACE_AFTER ? pace(props.typed, passed()) : "–"}
                            label="per second"
                        />
                    </Show>
                    <Show when={props.aim !== undefined}>
                        <Cell
                            value={
                                left() === 0 ? (
                                    <TickIcon />
                                ) : (
                                    `${left() < 0 ? "+" : ""}${count(Math.abs(left()))}`
                                )
                            }
                            label={left() > 0 ? "to go" : left() === 0 ? "reached" : "past goal"}
                            met={left() <= 0}
                        />
                    </Show>
                    <Show when={isPlace()}>
                        <Cell
                            value={count(nextHundred())}
                            label={`to go, chunk ${count(chunkOf(props.session.reached + 1))}`}
                        />
                        <button type="button" onClick={() => props.onDone()}>
                            Done
                        </button>
                    </Show>
                </div>
            </Show>
        </div>
    );
}

function Cell(props: { value: JSX.Element; label: string; met?: boolean }) {
    return (
        <p data-met={props.met || undefined}>
            <b>{props.value}</b>
            <span>{props.label}</span>
        </p>
    );
}
