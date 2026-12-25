import {
    bySlot,
    FIRST_WORN,
    findItem,
    ITEMS,
    type ItemId,
    SLOTS,
    type Worn,
    wearable,
} from "../rewards/wardrobe";

/** The app's color. */
export const COLORS = ["lime", "mint", "ocean", "grape", "rose", "ember"] as const;
export type Color = (typeof COLORS)[number];

/** What the player chose and has on every device. */
export interface Prefs {
    /** The digits the player wants to recite in one ranked run; null until they pick. */
    goal: number | null;
    color: Color;
    worn: Worn;
    /** The one thing in the shop the player saves up for. */
    wish: ItemId | null;
}

/** One device's choices, next to what it last saw of the account's. */
export interface SharedPrefs {
    prefs: Prefs;
    known: Prefs;
}

export const FIRST_GOAL = 100;
export const MOST_GOAL = 100_000;

const EVERY_ITEM: ReadonlySet<ItemId> = new Set(ITEMS.map(({ id }) => id));
const FIRST: Prefs = { goal: null, color: "lime", worn: FIRST_WORN, wish: null };
export const NO_PREFS: SharedPrefs = { prefs: FIRST, known: FIRST };

const pick = <T>(mine: T, before: T, theirs: T): T => (mine === before ? theirs : mine);

/** Takes in the account's choices. One that was changed here since wins. */
export function meetPrefs({ prefs, known }: SharedPrefs, theirs: Prefs): SharedPrefs {
    return {
        prefs: {
            goal: pick(prefs.goal, known.goal, theirs.goal),
            color: pick(prefs.color, known.color, theirs.color),
            worn: bySlot((slot) => pick(prefs.worn[slot], known.worn[slot], theirs.worn[slot])),
            wish: pick(prefs.wish, known.wish, theirs.wish),
        },
        known: theirs,
    };
}

/** What the account should hold, or null when it does already. */
export function prefsToSend({ prefs, known }: SharedPrefs): Prefs | null {
    const isSame =
        prefs.goal === known.goal &&
        prefs.color === known.color &&
        prefs.wish === known.wish &&
        SLOTS.every((slot) => prefs.worn[slot] === known.worn[slot]);

    return isSame ? null : prefs;
}

export function packPrefs({ goal, color, worn, wish }: Prefs): string {
    return JSON.stringify({ goal, color, worn, wish });
}

/** What it can't read, such as a color of a newer app, is as if it was never chosen. */
export function unpackPrefs(value: string): Prefs {
    let read: unknown = null;

    try {
        read = JSON.parse(value);
    } catch {
        // Broken, so nothing was chosen.
    }

    const { goal, color, worn, wish } = { ...FIRST, ...(typeof read === "object" ? read : null) };

    return {
        goal: Number.isInteger(goal) && Number(goal) >= 1 && Number(goal) <= MOST_GOAL ? goal : FIRST.goal,
        color: COLORS.includes(color) ? color : FIRST.color,
        worn: wearable({ ...FIRST_WORN, ...worn }, EVERY_ITEM),
        wish: findItem(wish)?.price === undefined ? null : wish,
    };
}

/** What a device saved, with the choices an older version of the app didn't have yet. */
export const completePrefs = ({ prefs, known }: SharedPrefs): SharedPrefs => ({
    prefs: { ...FIRST, ...prefs },
    known: { ...FIRST, ...known },
});

export interface Aim {
    at: number;
    /** How much further than the best run it is; 0 once it is reached. */
    left: number;
    /** From 0 to 1. */
    share: number;
}

/** How far the best ranked run is on the way to the player's own goal. */
export function aimOf({ goal }: Prefs, best: number): Aim {
    const at = goal ?? FIRST_GOAL;

    return { at, left: Math.max(0, at - best), share: Math.min(1, best / at) };
}
