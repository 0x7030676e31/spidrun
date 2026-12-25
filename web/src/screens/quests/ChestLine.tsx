import type { Chest } from "@spidrun/core";
import { createSignal, onCleanup, onMount } from "solid-js";

import { isCalm } from "../../lib/motion";
import { chestCount, chestName } from "../../lib/rewardWords";
import { settle } from "../../lib/timeline";
import { ChestArt } from "../../ui/chestArt";
import styles from "./ChestLine.module.scss";

/** It leaves by itself after so long, in ms, unless a finger or the focus is on it. */
const STAYS = 6000;
const LEAVES = 200;
/** A finger that moved less only pressed, and one that moved further means it. In px. */
const PRESS = 6;
const PULLED = 36;

interface ChestLineProps {
    chests: readonly Chest[];
    onOpen: (chests: readonly Chest[]) => void;
    onGone: () => void;
}

/** Chests that were just put into the inventory, above the tabs for a few seconds. Up opens them, down sends it away. */
export function ChestLine(props: ChestLineProps) {
    const [isGoing, setGoing] = createSignal(false);
    let line!: HTMLDivElement;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** Where the finger came down, and how far it is from there. */
    let from: number | null = null;
    let pulled = 0;

    const name = (): string => {
        const [first] = props.chests;

        return props.chests.length === 1 && first ? chestName(first.tier) : chestCount(props.chests.length);
    };

    const leave = (): void => {
        clearTimeout(timer);
        setGoing(true);
        line.style.removeProperty("--pulled");
        timer = setTimeout(() => props.onGone(), isCalm() ? 0 : LEAVES);
    };
    const stay = (): void => clearTimeout(timer);
    const wait = (): void => {
        if (!isGoing()) {
            stay();
            timer = setTimeout(leave, STAYS);
        }
    };

    const lift = (): void => {
        if (from === null) {
            return;
        }

        from = null;
        delete line.dataset.held;

        if (pulled > PULLED) {
            leave();
            return;
        }

        line.style.removeProperty("--pulled");
        wait();

        if (pulled < -PULLED) {
            props.onOpen(props.chests);
        }
    };

    onMount(wait);
    onCleanup(stay);

    return (
        <div
            ref={line}
            class={styles.line}
            data-going={isGoing() || undefined}
            role="status"
            onFocusIn={stay}
            onFocusOut={wait}
            onKeyDown={({ key }) => key === "Escape" && leave()}
            onPointerDown={({ clientY }) => {
                stay();
                from = clientY;
                pulled = 0;
            }}
            onPointerMove={(event) => {
                if (from === null) {
                    return;
                }

                const by = event.clientY - from;

                if (line.dataset.held === undefined && Math.abs(by) > PRESS) {
                    line.dataset.held = "";
                    line.setPointerCapture(event.pointerId);
                }

                if (line.dataset.held !== undefined) {
                    pulled = by;
                    // Up it gives way less and less.
                    const shown = by > 0 ? by : -PULLED * settle(Math.min(1, -by / (4 * PULLED)));
                    line.style.setProperty("--pulled", `${shown}px`);
                }
            }}
            onPointerUp={lift}
            onPointerCancel={() => {
                pulled = 0;
                lift();
            }}
            on:click={{
                // Letting go of the button after a pull isn't a press of it.
                handleEvent: (event: MouseEvent) => {
                    if (event.detail > 0 && Math.abs(pulled) > PRESS) {
                        event.stopPropagation();
                    }
                },
                capture: true,
            }}
        >
            <span class={styles.art} aria-hidden="true">
                <ChestArt tier={props.chests.at(-1)?.tier ?? "plain"} />
            </span>
            <span class={styles.words}>
                <b>{name()}</b>
                <small>Kept in your inventory</small>
            </span>
            <button type="button" class={styles.open} onClick={() => props.onOpen(props.chests)}>
                Open
            </button>
        </div>
    );
}
