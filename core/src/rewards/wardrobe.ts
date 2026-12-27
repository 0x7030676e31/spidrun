import type { Entry, Ledger } from "./ledger";

/**
 * What can be changed, one thing at a time in each: what Rho has on, the color and the shape of the keys, the digits
 * while typing, what is behind the path, and what is behind a shared picture.
 */
export const SLOTS = [
    "head",
    "eyes",
    "neck",
    "paw",
    "band",
    "keys",
    "shape",
    "digits",
    "path",
    "share",
] as const;
export type Slot = (typeof SLOTS)[number];
/** A shared picture gets its look when it is made, so nothing for it is ever worn. */
export type WornSlot = Exclude<Slot, "share">;

export const isWornSlot = (slot: Slot): slot is WornSlot => slot !== "share";
export const WORN_SLOTS: readonly WornSlot[] = SLOTS.filter(isWornSlot);

/** Something to reach. */
export type Feat =
    | { kind: "chunks"; count: number }
    | { kind: "run"; digits: number }
    | { kind: "streak"; days: number }
    | { kind: "level"; level: number }
    /** A medal of this rank, 0 for the first one. */
    | { kind: "medal"; rank: number };

interface Listed {
    id: string;
    slot: Slot;
    /** In coins. */
    price?: number;
    /** What has to be reached before it can be bought. */
    needs?: Feat;
    /** What earns it, without a price. */
    from?: Feat;
}

/** In the order they are shown. Without a price or a feat it is there from the start. */
export const ITEMS = [
    { id: "cap", slot: "head", price: 150 },
    { id: "beanie", slot: "head", price: 300 },
    { id: "flower", slot: "head", price: 400 },
    { id: "bunny", slot: "head", price: 500 },
    { id: "chef", slot: "head", price: 700 },
    { id: "phones", slot: "head", price: 900 },
    { id: "cowboy", slot: "head", price: 1000 },
    { id: "pirate", slot: "head", price: 1200 },
    { id: "propeller", slot: "head", price: 1600 },
    { id: "tophat", slot: "head", price: 1800 },
    { id: "wizard", slot: "head", price: 2500 },
    { id: "halo", slot: "head", price: 4000, needs: { kind: "chunks", count: 25 } },
    { id: "grad", slot: "head", from: { kind: "chunks", count: 10 } },
    { id: "crown", slot: "head", from: { kind: "run", digits: 5000 } },
    { id: "glasses", slot: "eyes", price: 250 },
    { id: "patch", slot: "eyes", price: 350 },
    { id: "hearts", slot: "eyes", price: 450 },
    { id: "stars", slot: "eyes", price: 600 },
    { id: "threed", slot: "eyes", price: 700 },
    { id: "shades", slot: "eyes", price: 800 },
    { id: "goggles", slot: "eyes", price: 1000 },
    { id: "snorkel", slot: "eyes", price: 1200 },
    { id: "monocle", slot: "eyes", price: 1500 },
    { id: "pixel", slot: "eyes", from: { kind: "run", digits: 314 } },
    { id: "bow", slot: "neck", price: 100 },
    { id: "tie", slot: "neck", price: 200 },
    { id: "scarf", slot: "neck", price: 300 },
    { id: "bandana", slot: "neck", price: 450 },
    { id: "bell", slot: "neck", price: 600 },
    { id: "lei", slot: "neck", price: 900 },
    { id: "chain", slot: "neck", price: 2000 },
    { id: "cape", slot: "neck", price: 3000 },
    { id: "ribbon", slot: "neck", from: { kind: "medal", rank: 1 } },
    { id: "wings", slot: "neck", from: { kind: "chunks", count: 20 } },
    { id: "lollipop", slot: "paw", price: 250 },
    { id: "cocoa", slot: "paw", price: 300 },
    { id: "flag", slot: "paw", price: 350 },
    { id: "pencil", slot: "paw", price: 400 },
    { id: "balloon", slot: "paw", price: 600 },
    { id: "magnifier", slot: "paw", price: 800 },
    { id: "icecream", slot: "paw", price: 1000 },
    { id: "pie", slot: "paw", price: 1200 },
    { id: "wand", slot: "paw", price: 1800 },
    { id: "book", slot: "paw", from: { kind: "chunks", count: 5 } },
    { id: "band-green", slot: "band" },
    { id: "band-red-hot", slot: "band", from: { kind: "streak", days: 7 } },
    { id: "band-pink", slot: "band", from: { kind: "streak", days: 30 } },
    { id: "band-violet", slot: "band", from: { kind: "streak", days: 100 } },
    { id: "band-blue", slot: "band", from: { kind: "streak", days: 365 } },
    { id: "band-rainbow", slot: "band", from: { kind: "streak", days: 1000 } },
    { id: "band-ice", slot: "band", from: { kind: "level", level: 40 } },
    { id: "band-gold", slot: "band", from: { kind: "medal", rank: 2 } },
    { id: "band-night", slot: "band", from: { kind: "run", digits: 1000 } },
    { id: "keys-slate", slot: "keys" },
    { id: "keys-sunset", slot: "keys", price: 75 },
    { id: "keys-ocean", slot: "keys", price: 200 },
    { id: "keys-berry", slot: "keys", price: 200 },
    { id: "keys-mint", slot: "keys", price: 200 },
    { id: "keys-lavender", slot: "keys", price: 200 },
    { id: "keys-night", slot: "keys", price: 600 },
    { id: "keys-lava", slot: "keys", price: 900 },
    { id: "keys-ice", slot: "keys", price: 1200 },
    { id: "keys-gold", slot: "keys", price: 2000 },
    { id: "keys-rainbow", slot: "keys", price: 4000, needs: { kind: "medal", rank: 2 } },
    { id: "shape-round", slot: "shape", price: 500 },
    { id: "shape-square", slot: "shape", price: 500 },
    { id: "shape-pebble", slot: "shape", price: 700 },
    { id: "shape-leaf", slot: "shape", price: 900 },
    { id: "shape-typewriter", slot: "shape", price: 1800 },
    { id: "shape-arcade", slot: "shape", price: 2500 },
    { id: "shape-honeycomb", slot: "shape", from: { kind: "chunks", count: 3 } },
    { id: "shape-bear", slot: "shape", from: { kind: "level", level: 15 } },
    { id: "shape-gem", slot: "shape", from: { kind: "medal", rank: 3 } },
    { id: "digits-typewriter", slot: "digits", price: 500 },
    { id: "digits-pixel", slot: "digits", price: 600 },
    { id: "digits-stencil", slot: "digits", price: 700 },
    { id: "digits-chalk", slot: "digits", price: 900 },
    { id: "digits-western", slot: "digits", price: 1000 },
    { id: "digits-bubble", slot: "digits", price: 1200 },
    { id: "digits-calculator", slot: "digits", price: 1500 },
    { id: "digits-deco", slot: "digits", price: 1600 },
    { id: "digits-stitch", slot: "digits", price: 1800 },
    { id: "digits-neon", slot: "digits", price: 2000, needs: { kind: "run", digits: 200 } },
    { id: "digits-paper", slot: "digits", price: 2200 },
    { id: "digits-gothic", slot: "digits", price: 2500 },
    { id: "digits-brush", slot: "digits", from: { kind: "run", digits: 100 } },
    { id: "path-meadow", slot: "path", price: 600 },
    { id: "path-autumn", slot: "path", price: 1200 },
    { id: "path-beach", slot: "path", price: 1500 },
    { id: "path-snow", slot: "path", price: 1800 },
    { id: "path-desert", slot: "path", price: 2200 },
    { id: "path-city", slot: "path", price: 3000 },
    { id: "path-volcano", slot: "path", price: 3500 },
    { id: "path-space", slot: "path", price: 4000, needs: { kind: "level", level: 50 } },
    { id: "ink-pink", slot: "share", price: 100 },
    { id: "ink-red", slot: "share", price: 100 },
    { id: "ink-mint", slot: "share", price: 150 },
    { id: "ink-gold", slot: "share", price: 200 },
    { id: "ink-pearl", slot: "share", price: 250 },
    { id: "share-paper", slot: "share", price: 150 },
    { id: "share-notebook", slot: "share", price: 200 },
    { id: "share-confetti", slot: "share", price: 300 },
    { id: "share-blueprint", slot: "share", price: 350 },
    { id: "share-sunset", slot: "share", price: 450 },
    { id: "share-waves", slot: "share", price: 550 },
    { id: "share-stars", slot: "share", price: 650 },
    { id: "share-aurora", slot: "share", price: 750 },
    { id: "share-frame", slot: "share", price: 1500 },
] as const satisfies readonly Listed[];

export type ItemId = (typeof ITEMS)[number]["id"];
/** The items for one place. */
export type ItemFor<S extends Slot> = Extract<(typeof ITEMS)[number], { slot: S }>["id"];

export interface Item extends Listed {
    id: ItemId;
}

/** What is worn in each place. */
export type Worn = Readonly<Record<WornSlot, ItemId | null>>;

export const bySlot = (make: (slot: WornSlot) => ItemId | null): Worn => ({
    head: make("head"),
    eyes: make("eyes"),
    neck: make("neck"),
    paw: make("paw"),
    band: make("band"),
    keys: make("keys"),
    shape: make("shape"),
    digits: make("digits"),
    path: make("path"),
});

const FIRST: Partial<Record<WornSlot, ItemId>> = { band: "band-green", keys: "keys-slate" };

/** Until something else is picked. */
export const FIRST_WORN: Worn = bySlot((slot) => FIRST[slot] ?? null);

/** Keys always have a color. Everything else can be taken off. */
export const comesOff = (slot: WornSlot): boolean => slot !== "keys";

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
    ITEMS.find(({ slot, from }: Item) => slot === "band" && from?.kind === "streak" && from.days === days)
        ?.id ?? null;

/** How far the player got, for what asks for a feat. */
export interface Achieved {
    /** Chunks learned. */
    learned: number;
    /** The furthest run from digit 1, in either mode. */
    best: number;
    /** The longest streak there ever was. */
    days: number;
    level: number;
    /** The best medal of any chunk, 0 for the first one. */
    rank: number;
}

const given = (ledger: Ledger): Set<string> =>
    new Set([...ledger.values()].flatMap(({ items }) => items.flatMap((text) => wornIn(text) ?? [])));

/** How far a feat is, never further than all of it. */
export function featProgress(
    feat: Feat,
    { learned, best, days, level, rank }: Achieved,
): { now: number; of: number } {
    const upTo = (now: number, of: number) => ({ now: Math.min(now, of), of });

    switch (feat.kind) {
        case "chunks":
            return upTo(learned, feat.count);
        case "run":
            return upTo(best, feat.digits);
        case "streak":
            return upTo(days, feat.days);
        case "level":
            return upTo(level, feat.level);
        case "medal":
            return upTo(rank, feat.rank);
    }
}

export function isReached(feat: Feat, achieved: Achieved): boolean {
    const { now, of } = featProgress(feat, achieved);

    return now === of;
}

/** Everything the player has. What was reached once stays. */
export function ownedOf(ledger: Ledger, achieved: Achieved): ReadonlySet<ItemId> {
    const had = given(ledger);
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

    return all
        .filter(({ id, price, needs }) => price !== undefined && !needs && !had.has(id))
        .map(({ id }) => id);
}

export function canBuy(id: ItemId, owned: ReadonlySet<ItemId>, coins: number, achieved: Achieved): boolean {
    const { price, needs } = itemOf(id);

    return (
        price !== undefined &&
        price <= coins &&
        !owned.has(id) &&
        (needs === undefined || isReached(needs, achieved))
    );
}

/** Named after the item, so nothing is paid for twice. */
export function buyOf(id: ItemId): Entry {
    const { price } = itemOf(id);

    if (price === undefined) {
        throw new Error(`${id} is not for sale`);
    }

    return { id: `buy:${id}`, kind: "buy", coins: -price, items: [wearItem(id)] };
}

/** `worn` with the first thing in place of what isn't the player's, or belongs somewhere else. */
export function wearable(worn: Worn, owned: ReadonlySet<ItemId>): Worn {
    const at = (slot: WornSlot): ItemId | null => {
        if (worn[slot] === null && comesOff(slot)) {
            return null;
        }

        const item = findItem(worn[slot]);

        return item?.slot === slot && owned.has(item.id) ? item.id : FIRST_WORN[slot];
    };

    return bySlot(at);
}
