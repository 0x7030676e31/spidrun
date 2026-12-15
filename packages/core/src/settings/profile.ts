import { type BreaksSetting, validBreaks } from "../chunks/chunks";
import type { KeypadKind, ZeroPosition } from "../keypad/keypad";
import { type ChestClaim, LOOK_IDS, type LookId, type Purchase, SHOP_ITEMS } from "../progression/economy";
import type { MasteryClaim } from "../progression/masteryChests";
import { chestDecimals, QUESTS_PER_DAY } from "../progression/quests";
import type { InputStyle } from "../run/types";
import { type ReferenceBestSetting, ROLLOVER_MAX_HOUR, type RolloverChange } from "./settings";

export type TimerMode = "live" | "end";
export type ScrambleMode = "off" | "perRun" | "perDigit";
export type Theme = "system" | "dark" | "light";
export type Palette = "lime" | "ocean" | "ember" | "grape" | "rose";
export type KeypadSize = "s" | "m" | "l";
export type KeypadHand = "left" | "right" | "center";
/** Square keys, or keys stretched to fill the width. */
export type KeyShape = "square" | "wide";
/** 0 is off; each step makes the pulses longer, since a web app can't set how hard the motor runs. */
export type VibrationLevel = 0 | 1 | 2 | 3;

export const PALETTES: readonly Palette[] = ["lime", "ocean", "ember", "grape", "rose"];

export interface Profile {
    keypad: KeypadKind;
    keypadSize: KeypadSize;
    keypadHand: KeypadHand;
    keyShape: KeyShape;
    zero: ZeroPosition;
    /** Confirm on the left and delete on the right. */
    swapActions: boolean;
    inputStyle: InputStyle;
    timer: TimerMode;
    digitGroup: 10 | 20;
    /** 0 to 100; 0 is silent. */
    volume: number;
    vibration: VibrationLevel;
    hintDelaySec: number | null;
    scramble: ScrambleMode;
    goal: number | null;
    /** Chunk number, at least 1. */
    /** Legacy manual frontier, retained so existing players keep their unlocked map pages. */
    frontier: number;
    /** Sorted ascending by effectiveFrom. */
    rollover: RolloverChange[];
    referenceBest: ReferenceBestSetting | null;
    theme: Theme;
    palette: Palette;
    /** The goal bar in Ranked and Practice runs from digit 1. */
    showGoalProgress: boolean;
    /** Key is the chunk number as a string. */
    layouts: Record<string, BreaksSetting>;
    /** Everything bought with decimals, oldest first. */
    purchases: Purchase[];
    /** Quest chests opened. */
    claims: ChestClaim[];
    masteryClaims: MasteryClaim[];
    /** The look the figure wears; must be one that was bought. */
    look: LookId | null;
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const HINT_DELAY_MAX_SEC = 30;
const DEFAULT_VOLUME = 50;
const DEFAULT_VIBRATION: VibrationLevel = 2;
const VIBRATION_LEVELS: readonly VibrationLevel[] = [0, 1, 2, 3];

export function defaultProfile(): Profile {
    return {
        keypad: "phone",
        keypadSize: "m",
        keypadHand: "center",
        keyShape: "square",
        zero: "middle",
        swapActions: false,
        inputStyle: "classic",
        timer: "live",
        digitGroup: 10,
        volume: DEFAULT_VOLUME,
        vibration: DEFAULT_VIBRATION,
        hintDelaySec: null,
        scramble: "off",
        goal: null,
        frontier: 1,
        rollover: [],
        referenceBest: null,
        theme: "system",
        palette: "lime",
        showGoalProgress: true,
        layouts: {},
        purchases: [],
        claims: [],
        masteryClaims: [],
        look: null,
    };
}

function isRecord(v: unknown): v is Record<string, unknown> {
    return typeof v === "object" && v !== null && !Array.isArray(v);
}

function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
    return options.find((o) => o === v) ?? fallback;
}

function isDay(v: unknown): v is string {
    return typeof v === "string" && DAY_PATTERN.test(v);
}

function isIntegerIn(v: unknown, min: number, max: number): v is number {
    return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

function isNumberArray(v: unknown): v is number[] {
    return Array.isArray(v) && v.every((n) => typeof n === "number");
}

function sanitizeRollover(v: unknown): RolloverChange[] {
    if (!Array.isArray(v)) {
        return [];
    }

    const list: RolloverChange[] = [];

    for (const item of v) {
        if (!isRecord(item) || !isIntegerIn(item.hour, 0, ROLLOVER_MAX_HOUR) || !isDay(item.effectiveFrom)) {
            return [];
        }

        const previous = list.at(-1);

        if (previous !== undefined && item.effectiveFrom < previous.effectiveFrom) {
            return [];
        }

        list.push({ hour: item.hour, effectiveFrom: item.effectiveFrom });
    }

    return list;
}

function sanitizeReferenceBest(v: unknown): ReferenceBestSetting | null {
    if (!isRecord(v) || !isIntegerIn(v.value, 0, Number.MAX_SAFE_INTEGER) || !isDay(v.rebasedOn)) {
        return null;
    }

    return { value: v.value, rebasedOn: v.rebasedOn };
}

function sanitizeBreaksSetting(v: unknown): BreaksSetting | null {
    if (
        !isRecord(v) ||
        !isNumberArray(v.breaks) ||
        !isNumberArray(v.sections) ||
        typeof v.changedAt !== "number" ||
        !Number.isFinite(v.changedAt) ||
        v.changedAt < 0 ||
        !validBreaks(v.breaks)
    ) {
        return null;
    }

    const { breaks, sections, changedAt } = v;

    if (!sections.every((s) => breaks.includes(s))) {
        return null;
    }

    return { breaks, sections, changedAt };
}

function sanitizeLayouts(v: unknown): Record<string, BreaksSetting> {
    const layouts: Record<string, BreaksSetting> = {};

    if (!isRecord(v)) {
        return layouts;
    }

    for (const [key, value] of Object.entries(v)) {
        const chunk = Number(key);
        const setting = sanitizeBreaksSetting(value);

        if (Number.isInteger(chunk) && chunk >= 1 && String(chunk) === key && setting !== null) {
            layouts[key] = setting;
        }
    }

    return layouts;
}

/** Null (no delay) unless a whole number of seconds from 1 to HINT_DELAY_MAX_SEC. */
export function normalizeHintDelaySec(v: unknown): number | null {
    return isIntegerIn(v, 1, HINT_DELAY_MAX_SEC) ? v : null;
}

/** Null (no goal) unless a positive finite number. */
export function normalizeGoal(v: unknown): number | null {
    return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
}

/** A chunk number: rounded down, at least 1. */
export function normalizeFrontier(v: unknown): number {
    return typeof v === "number" && Number.isFinite(v) ? Math.max(1, Math.floor(v)) : 1;
}

export function sanitizeProfile(raw: unknown): Profile {
    const d = defaultProfile();

    if (!isRecord(raw)) {
        return d;
    }

    const purchases = sanitizePurchases(raw.purchases);

    return {
        keypad: oneOf(raw.keypad, ["phone", "calculator"], d.keypad),
        keypadSize: oneOf(raw.keypadSize, ["s", "m", "l"], d.keypadSize),
        keypadHand: oneOf(raw.keypadHand, ["left", "right", "center"], d.keypadHand),
        keyShape: oneOf(raw.keyShape, ["square", "wide"], d.keyShape),
        zero: oneOf(raw.zero, ["middle", "left", "right", "wide"], d.zero),
        swapActions: typeof raw.swapActions === "boolean" ? raw.swapActions : d.swapActions,
        inputStyle: oneOf(raw.inputStyle, ["classic", "runway"], d.inputStyle),
        timer: oneOf(raw.timer, ["live", "end"], d.timer),
        digitGroup: raw.digitGroup === 10 || raw.digitGroup === 20 ? raw.digitGroup : d.digitGroup,
        // Profiles from before the sliders only have on/off switches.
        volume: isIntegerIn(raw.volume, 0, 100) ? raw.volume : raw.sound === false ? 0 : d.volume,
        vibration:
            VIBRATION_LEVELS.find((level) => level === raw.vibration) ??
            (raw.haptics === false ? 0 : d.vibration),
        hintDelaySec: normalizeHintDelaySec(raw.hintDelaySec),
        scramble: oneOf(raw.scramble, ["off", "perRun", "perDigit"], d.scramble),
        goal: normalizeGoal(raw.goal),
        frontier: normalizeFrontier(raw.frontier),
        rollover: sanitizeRollover(raw.rollover),
        referenceBest: sanitizeReferenceBest(raw.referenceBest),
        theme: oneOf(raw.theme, ["system", "dark", "light"], d.theme),
        palette: oneOf(raw.palette, PALETTES, d.palette),
        showGoalProgress:
            typeof raw.showGoalProgress === "boolean" ? raw.showGoalProgress : d.showGoalProgress,
        layouts: sanitizeLayouts(raw.layouts),
        purchases,
        claims: sanitizeClaims(raw.claims),
        masteryClaims: Array.isArray(raw.masteryClaims)
            ? raw.masteryClaims
                  .filter(
                      (c): c is MasteryClaim =>
                          c !== null &&
                          typeof c === "object" &&
                          typeof c.key === "string" &&
                          /^[1-9]\d*:[A-Za-z]+:\d+$/.test(c.key) &&
                          Number.isSafeInteger(c.decimals) &&
                          c.decimals > 0,
                  )
                  .map(({ key, decimals }) => ({ key, decimals }))
            : [],
        look: wornLook(raw.look, purchases),
    };
}

/** Only a look that was bought can be worn. */
function wornLook(v: unknown, purchases: readonly Purchase[]): LookId | null {
    const look = LOOK_IDS.find((id) => id === v);

    return look !== undefined && purchases.some((p) => p.item === `look:${look}`) ? look : null;
}

function sanitizePurchases(v: unknown): Purchase[] {
    if (!Array.isArray(v)) {
        return [];
    }

    return v.flatMap((item): Purchase[] => {
        if (!isRecord(item) || !isDay(item.day) || !isIntegerIn(item.price, 0, Number.MAX_SAFE_INTEGER)) {
            return [];
        }

        const shopItem = SHOP_ITEMS.find((s) => s === item.item);

        return shopItem === undefined ? [] : [{ day: item.day, item: shopItem, price: item.price }];
    });
}

function sanitizeClaims(v: unknown): ChestClaim[] {
    if (!Array.isArray(v)) {
        return [];
    }

    return v.flatMap((item): ChestClaim[] =>
        isRecord(item) && isDay(item.day) && isIntegerIn(item.quest, 0, QUESTS_PER_DAY - 1)
            ? [
                  {
                      day: item.day,
                      quest: item.quest,
                      // Claims from before payouts were stored get what their chest pays today.
                      decimals: isIntegerIn(item.decimals, 0, Number.MAX_SAFE_INTEGER)
                          ? item.decimals
                          : chestDecimals(item.day, item.quest),
                  },
              ]
            : [],
    );
}
