import type { DayKey } from "../util/day";
import type { Entry, Ledger } from "./ledger";

const FREEZE = "freeze:";

/** A streak freeze in an entry. The day it came on is part of it, since it can't forgive a day before. */
export const freezeItem = (day: DayKey): string => FREEZE + day;

/** The day a freeze came on, or null when `item` is something else. */
export const freezeDay = (item: string): DayKey | null =>
    item.startsWith(FREEZE) ? item.slice(FREEZE.length) : null;

/** The day of every freeze that was bought or found, used or not. */
export const freezesIn = (entries: readonly Entry[]): DayKey[] =>
    entries.flatMap(({ items }) => items.flatMap((item) => freezeDay(item) ?? []));

/** In coins, for the first, the second and the third the player has at once. */
const PRICES = [100, 200, 300] as const;

/** What the next one costs with `held` there already. Null when there are too many to buy one. */
export const freezePrice = (held: number): number | null => PRICES[held] ?? null;

const bought = (n: number): string => `buy:freeze:${n}`;

/** Named after how many were bought before it. Null when there are too many to buy one. */
export function freezeBuy(ledger: Ledger, held: number, day: DayKey): Entry | null {
    const price = freezePrice(held);
    let n = 1;

    while (ledger.has(bought(n))) {
        n++;
    }

    return price === null ? null : { id: bought(n), kind: "buy", coins: -price, items: [freezeItem(day)] };
}
