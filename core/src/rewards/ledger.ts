/**
 * Something claimed or paid for. Its id says what it is, such as "quest:2026-12-22:easy", so the same thing can't be
 * there twice, and an entry never changes once it is saved.
 */
export interface Entry {
    id: string;
    kind: "claim" | "buy";
    /** Whole coins: what it paid, or below zero for what it cost. */
    coins: number;
    /** What else it holds, each a short text. What they mean depends on the entry. */
    items: readonly string[];
}

/** Looks entries up by their id. */
export type Ledger = ReadonlyMap<string, Entry>;

export const ledgerOf = (entries: readonly Entry[]): Ledger =>
    new Map(entries.map((entry) => [entry.id, entry]));

const MOST_ITEMS = 200;

/** Null for anything this app can't read. */
export function readEntry(id: string, { kind, coins, items }: Record<string, unknown>): Entry | null {
    return (kind === "claim" || kind === "buy") &&
        Number.isInteger(coins) &&
        Array.isArray(items) &&
        items.length <= MOST_ITEMS &&
        items.every((item) => typeof item === "string")
        ? { id, kind, coins: Number(coins), items }
        : null;
}
