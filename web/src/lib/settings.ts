import type { Input } from "@spidrun/core";

import { remember, rememberAs } from "./remember";

/** What the player set on this device only. The goal and the color follow them everywhere and live in their account. */

const oneOf =
    <T extends string>(all: readonly T[]) =>
    (kept: unknown): T | null =>
        all.find((option) => option === kept) ?? null;

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
// Not "theme": that was the old app's, and forgetOldApp clears it at every start. site/render.ts reads this one too.
export const [theme, setTheme] = rememberAs<Theme>("app-theme", "system", oneOf(THEMES));

/** In percent. At the normal strength everything lasts as long as it was made to. */
export const NORMAL_BUZZ = 40;
export const [buzzStrength, setBuzzStrength] = rememberAs("vibration", NORMAL_BUZZ, (kept) =>
    typeof kept === "number" && kept >= 0 && kept <= 100 ? kept : null,
);

/** The time and the pace while typing. A result always has them. */
export const [showsTime, setShowsTime] = remember("show-time", true);
/** A thin bar on the way to the player's goal, in Ranked. */
export const [showsGoal, setShowsGoal] = remember("show-goal", true);

/** A new group's whole way over the keypad, and not only the next key. Picked in a lesson. */
export const [showsPath, setShowsPath] = remember("show-path", false);

export const INPUTS: readonly Input[] = ["classic", "runway"];
/** How digits are entered, from the next session on. No Mercy is always Classic. */
export const [input, setInput] = rememberAs<Input>("input", "classic", oneOf(INPUTS));

export interface PadLook {
    /** Which row is on top: 1 2 3 or 7 8 9. */
    order: "phone" | "calculator";
    size: "s" | "m" | "l";
    keys: "square" | "wide";
    /** Where square keys stand. Wide ones take the whole width. */
    place: "left" | "middle" | "right";
    /** Runway shares its row with two more keys, so there it is never wide. */
    zero: "left" | "middle" | "right" | "wide";
    /** Which of the two is Runway's Check. The other one deletes. */
    check: "left" | "right";
}

export const PAD_OPTIONS: { [Name in keyof PadLook]: readonly PadLook[Name][] } = {
    order: ["phone", "calculator"],
    size: ["s", "m", "l"],
    keys: ["square", "wide"],
    place: ["left", "middle", "right"],
    zero: ["left", "middle", "right", "wide"],
    check: ["left", "right"],
};

export const FIRST_PAD: PadLook = {
    order: "phone",
    size: "m",
    keys: "square",
    place: "middle",
    zero: "middle",
    check: "right",
};

/** Anything it can't read is as it was at first. */
export function readPad(kept: unknown): PadLook {
    const read: Partial<Record<keyof PadLook, unknown>> =
        typeof kept === "object" && kept !== null ? kept : {};
    const pick = <Name extends keyof PadLook>(name: Name): PadLook[Name] =>
        oneOf<PadLook[Name]>(PAD_OPTIONS[name])(read[name]) ?? FIRST_PAD[name];

    return {
        order: pick("order"),
        size: pick("size"),
        keys: pick("keys"),
        place: pick("place"),
        zero: pick("zero"),
        check: pick("check"),
    };
}

export const [padLook, setPadLook] = rememberAs("keypad", FIRST_PAD, readPad);
