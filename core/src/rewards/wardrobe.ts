import type { Entry, Ledger } from "./ledger";

/** Where something is worn. `keys` is the keypad. */
export const SLOTS = ["head", "eyes", "neck", "band", "keys"] as const;
export type Slot = (typeof SLOTS)[number];

/** What earns something that can't be bought. */
export type Feat =
    | { kind: "chunks"; count: number }
    | { kind: "run"; digits: number }
    | { kind: "streak"; days: number };

interface Listed {
    id: string;
    slot: Slot;
    /** In coins. */
    price?: number;
    from?: Feat;
}

/** In the order they are shown. Without a price or a feat it is there from the start. */
export const ITEMS = [
    { id: "cap", slot: "head", price: 400 },
    { id: "beanie", slot: "head", price: 600 },
    { id: "phones", slot: "head", price: 1200 },
    { id: "wizard", slot: "head", price: 2500 },
    { id: "grad", slot: "head", from: { kind: "chunks", count: 10 } },
    { id: "crown", slot: "head", from: { kind: "run", digits: 5000 } },
    { id: "glasses", slot: "eyes", price: 400 },
    { id: "shades", slot: "eyes", price: 800 },
    { id: "bow", slot: "neck", price: 300 },
    { id: "chain", slot: "neck", price: 2000 },
    { id: "band-green", slot: "band" },
    { id: "band-red-hot", slot: "band", from: { kind: "streak", days: 7 } },
    { id: "band-pink", slot: "band", from: { kind: "streak", days: 30 } },
    { id: "band-violet", slot: "band", from: { kind: "streak", days: 100 } },
    { id: "band-blue", slot: "band", from: { kind: "streak", days: 365 } },
    { id: "band-rainbow", slot: "band", from: { kind: "streak", days: 1000 } },
    { id: "keys-slate", slot: "keys" },
    { id: "keys-ocean", slot: "keys", price: 500 },
    { id: "keys-berry", slot: "keys", price: 500 },
    { id: "keys-gold", slot: "keys", price: 2000 },
] as const satisfies readonly Listed[];

export type ItemId = (typeof ITEMS)[number]["id"];
/** The items for one place. */
export type ItemFor<S extends Slot> = Extract<(typeof ITEMS)[number], { slot: S }>["id"];

export interface Item extends Listed {
    id: ItemId;
}

/** What is worn in each place. */
export type Worn = Readonly<Record<Slot, ItemId | null>>;

export const FIRST_WORN: Worn = {
    head: null,
    eyes: null,
    neck: null,
    band: "band-green",
    keys: "keys-slate",
};

export const bySlot = (make: (slot: Slot) => ItemId | null): Worn => ({
    head: make("head"),
    eyes: make("eyes"),
    neck: make("neck"),
    band: make("band"),
    keys: make("keys"),
});

const BY_ID: ReadonlyMap<string, Item> = new Map(ITEMS.map((item) => [item.id, item]));

/** Null for what this app doesn't know, such as something of a newer one. */
export const findItem = (id: unknown): Item | null =>
    (typeof id === "string" ? BY_ID.get(id) : undefined) ?? null;

export function itemOf(id: ItemId): Item {
    const item = findItem(id);

    if (!item) {
        throw new Error(`no such item: ${id}`);
    }

    return item;
}

const WEAR = "wear:";

export const wearItem = (id: string): string => WEAR + id;

/** The other way round: what an entry's text gives to wear, if it does. */
export const wornIn = (text: string): string | null =>
    text.startsWith(WEAR) ? text.slice(WEAR.length) : null;

/** The headband that day `days` of a streak brings, or null. */
export const headbandFor = (days: number): ItemId | null =>
    ITEMS.find((item: Item) => item.from?.kind === "streak" && item.from.days === days)?.id ?? null;

interface Achieved {
    ledger: Ledger;
    /** Chunks learned. */
    learned: number;
    /** The furthest run from digit 1, in either mode. */
    best: number;
    /** The longest streak there ever was. */
    days: number;
}

const given = (ledger: Ledger): Set<string> =>
    new Set([...ledger.values()].flatMap(({ items }) => items.flatMap((text) => wornIn(text) ?? [])));

function isReached(feat: Feat, { learned, best, days }: Achieved): boolean {
    switch (feat.kind) {
        case "chunks":
            return learned >= feat.count;
        case "run":
            return best >= feat.digits;
        case "streak":
            return days >= feat.days;
    }
}

/** Everything the player has. What was reached once stays. */
export function ownedOf(achieved: Achieved): ReadonlySet<ItemId> {
    const had = given(achieved.ledger);
    const all: readonly Item[] = ITEMS;

    return new Set(
        all
            .filter(
                ({ id, price, from }) =>
                    had.has(id) || (from ? isReached(from, achieved) : price === undefined),
            )
            .map(({ id }) => id),
    );
}

/** What a chest can still hold. Never what has to be earned. */
export function unownedOf(ledger: Ledger): ItemId[] {
    const had = given(ledger);
    const all: readonly Item[] = ITEMS;

    return all.filter(({ id, price }) => price !== undefined && !had.has(id)).map(({ id }) => id);
}

export function canBuy(id: ItemId, owned: ReadonlySet<ItemId>, coins: number): boolean {
    const { price } = itemOf(id);

    return price !== undefined && price <= coins && !owned.has(id);
}

/** Named after the item, so nothing is paid for twice. */
export function buyOf(id: ItemId): Entry {
    const { price } = itemOf(id);

    if (price === undefined) {
        throw new Error(`${id} is not for sale`);
    }

    return { id: `buy:${id}`, kind: "buy", coins: -price, items: [wearItem(id)] };
}

/** `worn` without what isn't the player's, or belongs somewhere else. */
export function wearable(worn: Worn, owned: ReadonlySet<ItemId>): Worn {
    const at = (slot: Slot): ItemId | null => {
        const item = findItem(worn[slot]);

        return item?.slot === slot && owned.has(item.id) ? item.id : FIRST_WORN[slot];
    };

    return bySlot(at);
}
