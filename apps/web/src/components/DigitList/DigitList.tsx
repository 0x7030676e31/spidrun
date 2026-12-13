import { type Entry, milestoneTier } from "@spidrun/core";
import { createEffect, createMemo, For, Index, type JSX, Show } from "solid-js";

import styles from "./DigitList.module.scss";

interface DigitListProps {
    entries: Entry[];
    buffer?: number[];
    /** Position of the next digit to type; where the buffer and hint start. */
    cursor?: number;
    group: 10 | 20;
    hint?: number | null;
    showLeadingThree?: boolean;
    /** Digits shown faded before the run, as if already typed; `from` is the first one's position. */
    context?: { from: number; digits: string };
}

interface ExtraCell {
    pos: number;
    digit: number;
    kind: "pending" | "hint" | "context";
}

type Cell = Entry | ExtraCell;

const LINE_LENGTH = 100;

function isExtra(cell: Cell): cell is ExtraCell {
    return "kind" in cell;
}

function chunkBy<T>(items: T[], keyOf: (item: T) => number): T[][] {
    const chunks: T[][] = [];
    let lastKey: number | null = null;

    for (const item of items) {
        const key = keyOf(item);

        if (key !== lastKey) {
            chunks.push([]);
            lastKey = key;
        }

        chunks[chunks.length - 1]?.push(item);
    }

    return chunks;
}

/** The position the line before this one ended at: 100, 200, … */
function dividerAt(groups: Cell[][]): number {
    const first = groups[0]?.[0]?.pos ?? 1;

    return (Math.ceil(first / LINE_LENGTH) - 1) * LINE_LENGTH;
}

export default function DigitList(p: DigitListProps): JSX.Element {
    let scroller: HTMLDivElement | undefined;

    const tiers = createMemo(() => {
        const result = new Map<Entry, number>();
        let correct = 0;

        for (const entry of p.entries) {
            if (!entry.correct) {
                continue;
            }

            correct += 1;
            const tier = milestoneTier(correct);

            if (tier !== null) {
                result.set(entry, tier);
            }
        }

        return result;
    });

    const cells = createMemo((): Cell[] => {
        const context: Cell[] = [...(p.context?.digits ?? "")].map((digit, i) => ({
            pos: (p.context?.from ?? 0) + i,
            digit: Number(digit),
            kind: "context",
        }));
        const result: Cell[] = [...context, ...p.entries];
        let pos = p.cursor ?? (p.entries[p.entries.length - 1]?.pos ?? 0) + 1;

        for (const digit of p.buffer ?? []) {
            result.push({ pos, digit, kind: "pending" });
            pos += 1;
        }

        if (p.hint !== null && p.hint !== undefined) {
            result.push({ pos, digit: p.hint, kind: "hint" });
        }

        return result;
    });

    const lines = createMemo(() =>
        chunkBy(cells(), (cell) => Math.ceil(cell.pos / LINE_LENGTH)).map((line) =>
            chunkBy(line, (cell) => Math.ceil(cell.pos / p.group)),
        ),
    );

    // Hundreds whose digit was typed correctly; their divider labels light up.
    const reached = createMemo(() => {
        const result = new Set<number>();

        for (const entry of p.entries) {
            if (entry.correct && entry.pos % LINE_LENGTH === 0) {
                result.add(entry.pos);
            }
        }

        return result;
    });

    createEffect(() => {
        cells();

        if (scroller) {
            scroller.scrollTop = scroller.scrollHeight;
        }
    });

    return (
        <div class={styles.list} ref={scroller} data-digit-list>
            <Index each={lines()}>
                {(groups, lineIndex) => (
                    <>
                        <Show when={lineIndex > 0}>
                            <div
                                class={styles.divider}
                                data-divider={dividerAt(groups())}
                                data-reached={reached().has(dividerAt(groups())) ? "" : undefined}
                            >
                                {dividerAt(groups())}
                            </div>
                        </Show>
                        <div class={styles.line} data-line>
                            <span class={styles.gutter} data-gutter>
                                <Show when={lineIndex === 0 && p.showLeadingThree && p.entries[0]?.pos === 1}>
                                    <span data-leading>3.</span>
                                </Show>
                            </span>
                            <span class={styles.groups}>
                                <Index each={groups()}>
                                    {(group) => (
                                        <span class={styles.group} data-group>
                                            <For each={group()}>
                                                {(cell) => (
                                                    <span
                                                        class={styles.digit}
                                                        data-pos={
                                                            isExtra(cell) && cell.kind === "context"
                                                                ? undefined
                                                                : cell.pos
                                                        }
                                                        data-context={
                                                            isExtra(cell) && cell.kind === "context"
                                                                ? cell.pos
                                                                : undefined
                                                        }
                                                        data-tier={
                                                            isExtra(cell) ? undefined : tiers().get(cell)
                                                        }
                                                        data-wrong={
                                                            !isExtra(cell) && !cell.correct ? "" : undefined
                                                        }
                                                        data-pending={
                                                            isExtra(cell) && cell.kind === "pending"
                                                                ? ""
                                                                : undefined
                                                        }
                                                        data-hint={
                                                            isExtra(cell) && cell.kind === "hint"
                                                                ? ""
                                                                : undefined
                                                        }
                                                    >
                                                        {cell.digit}
                                                    </span>
                                                )}
                                            </For>
                                        </span>
                                    )}
                                </Index>
                            </span>
                        </div>
                    </>
                )}
            </Index>
        </div>
    );
}
