import { CHECKPOINT_EVERY, type ChunkMedal, type Learning } from "@spidrun/core";
import { For, onMount, Show } from "solid-js";

import { metalStyle } from "../../lib/medalLook";
import { digitsOf } from "../../lib/words";
import { Button } from "../../ui/Button";
import { NextIcon } from "../../ui/icons";
import { Rho } from "../../ui/Rho";
import { Sheet } from "../../ui/Sheet";
import styles from "./JumpSheet.module.scss";
import { learnedIn } from "./Learn";
import { type Stop, unitOf } from "./layout";

interface JumpSheetProps {
    open: boolean;
    /** The thousand digits the path shows now, and how many there are to pick from. */
    unit: number;
    units: number;
    learning: Learning;
    medals: readonly ChunkMedal[];
    at: Stop;
    onClose: () => void;
    onPick: (unit: number) => void;
    onShowKnown: () => void;
}

/** Every thousand digits so far, with a dot for each chunk in the color of its medal. */
export function JumpSheet(props: JumpSheetProps) {
    return (
        <Sheet open={props.open} title="Jump to" cross onClose={props.onClose}>
            <ul class={styles.list}>
                <For each={Array.from({ length: props.units }, (_, unit) => unit)}>
                    {(unit) => <Row {...props} row={unit} />}
                </For>
            </ul>
            <Button kind="quiet" onClick={() => props.onShowKnown()}>
                Show what you already know
            </Button>
        </Sheet>
    );
}

function Row(props: JumpSheetProps & { row: number }) {
    let item!: HTMLLIElement;
    const { row } = props;
    const learned = () => learnedIn(row, props.learning);
    const isHere = () => unitOf(props.at) === row;
    const medalAt = (i: number) => props.medals[row * CHECKPOINT_EVERY + i]?.medal;
    const isShown = props.unit === row;

    onMount(() => {
        const list = item.parentElement;

        if (isShown && list) {
            list.scrollTop = item.offsetTop - list.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
        }
    });

    return (
        <li ref={item}>
            <button
                type="button"
                aria-current={isShown || undefined}
                data-ahead={row > unitOf(props.at) || undefined}
                onClick={() => props.onPick(row)}
            >
                <span>
                    <b>{digitsOf([row * 1000 + 1, (row + 1) * 1000])}</b>
                    <span
                        class={styles.dots}
                        role="img"
                        aria-label={`${learned()} of ${CHECKPOINT_EVERY} chunks learned`}
                    >
                        {Array.from({ length: CHECKPOINT_EVERY }, (_, i) => (
                            <i
                                style={metalStyle(medalAt(i) ?? "bronze")}
                                data-look={
                                    i < learned() ? "done" : isHere() && i === learned() ? "now" : undefined
                                }
                            />
                        ))}
                    </span>
                </span>
                <Show when={isHere()} fallback={<NextIcon />}>
                    <Rho mood="happy" class={styles.rho} />
                </Show>
            </button>
        </li>
    );
}
