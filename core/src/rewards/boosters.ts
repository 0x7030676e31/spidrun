import type { Run } from "../account/run";
import type { DayKey } from "../util/day";
import { BOOSTS, type Boost, readExtra } from "./chests";
import type { Entry, Ledger } from "./ledger";

export const DOUBLES = ["xp", "coin"] as const;
/** What a booster doubles. */
export type Doubles = (typeof DOUBLES)[number];

/** Time taken from the boosters that were on during a session, in ms. What is named here was doubled, even at 0. */
export type Boosted = Partial<Record<Doubles, number>>;

/** A booster that wasn't started. */
export interface Booster {
    id: string;
    boost: Boost;
}

export interface Boosters {
    held: readonly Booster[];
    /** What is left of the started ones, in ms. It only passes while something is being typed. */
    left: Readonly<Record<Doubles, number>>;
}

const USED = "use:";
const MINUTE = 60_000;

export const doublesOf = (boost: Boost): Doubles => (boost.startsWith("xp") ? "xp" : "coin");
export const boostTime = (boost: Boost): number => Number(boost.slice(-2)) * MINUTE;

const startId = ({ id }: Pick<Booster, "id">): string => USED + id;

/** Starting a booster. Named after it, so it can't be started twice. */
export const startOf = (booster: Booster): Entry => ({
    id: startId(booster),
    kind: "claim",
    coins: 0,
    items: [USED + booster.boost],
});

const startedIn = ({ items }: Entry): Boost[] =>
    items.flatMap((item) => BOOSTS.find((boost) => USED + boost === item) ?? []);

/** Every booster an entry gave, each with a name that follows from the entry's own. */
const givenIn = ({ id, items }: Entry): Booster[] =>
    items
        .flatMap((item) => {
            const extra = readExtra(item);

            return extra?.kind === "boost" ? [extra.boost] : [];
        })
        .map((boost, i) => ({ id: i === 0 ? id : `${id}:${i + 1}`, boost }));

export function boostersOf(runs: readonly Run[], ledger: Ledger): Boosters {
    const entries = [...ledger.values()];
    const started = entries.flatMap(startedIn);
    const left = (kind: Doubles): number => {
        const all = started.reduce((sum, one) => sum + (doublesOf(one) === kind ? boostTime(one) : 0), 0);
        const used = runs.reduce((sum, { boosted }) => sum + (boosted?.[kind] ?? 0), 0);

        // Two devices can have used the same minutes while one of them was offline.
        return Math.max(0, all - used);
    };

    return {
        held: entries
            .flatMap(givenIn)
            .filter((booster) => !ledger.has(startId(booster)))
            .sort((a, b) => BOOSTS.indexOf(a.boost) - BOOSTS.indexOf(b.boost)),
        left: { xp: left("xp"), coin: left("coin") },
    };
}

/** What is on right now. A session keeps what was on when it began until it ends. */
export const boostsOn = ({ left }: Boosters): Doubles[] => DOUBLES.filter((kind) => left[kind] > 0);

/** What a session of `ms` took from the boosters it began with. */
export function boostedBy(on: readonly Doubles[], ms: number, { left }: Boosters): Boosted {
    return Object.fromEntries(on.map((kind) => [kind, Math.min(Math.max(0, ms), left[kind])]));
}

/** The one that is for sale, and what it costs the first, the second and the third time on one day. */
const FOR_SALE: Boost = "xp15";
const PRICES = [150, 300, 600] as const;

/** Buying a booster. Null when there were enough of them that day. */
export function boosterBuy(ledger: Ledger, day: DayKey): Entry | null {
    const idOf = (n: number): string => `buy:xp:${day}:${n}`;
    const bought = PRICES.findIndex((_, i) => !ledger.has(idOf(i + 1)));
    const price = PRICES[bought];

    return price === undefined
        ? null
        : { id: idOf(bought + 1), kind: "buy", coins: -price, items: [FOR_SALE] };
}
