import { CHUNK, type Plan, type Plans } from "../learning/plan";
import type { Boosted } from "../rewards/boosters";
import { MODES, type Mode } from "../session/session";
import type { Span } from "../util/span";
import type { Run } from "./run";

/** Goes up when an app from before couldn't read what is packed now, such as after a new mode. */
export const PACK_FORMAT = 1;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const CLASSIC = "classic";

/** A run as one short text, without its id. The same run always gives the same text. */
export function packRun(run: Run): string {
    return JSON.stringify([
        PACK_FORMAT,
        run.mode,
        run.day,
        run.at,
        run.from,
        run.to,
        run.ms,
        run.goal,
        run.xp,
        run.coins,
        run.slips,
        run.splits,
        run.earned,
        run.clean,
        run.aided,
        run.bonus,
        run.learned,
        run.checkpoints,
        ...(run.input || run.boosted ? [run.input ?? CLASSIC] : []),
        ...(run.boosted ? [[run.boosted.xp ?? null, run.boosted.coin ?? null]] : []),
    ]);
}

/** Null for anything this app can't read. */
export function unpackRun(id: string, packed: unknown): Run | null {
    const fields = parse(packed);

    if (!Array.isArray(fields) || fields[0] !== PACK_FORMAT) {
        return null;
    }

    const [, mode, day, at, from, to, ms, goal, xp, coins, ...lists] = fields as unknown[];
    const [slips, splits, earned, clean, aided, bonus, learned, checkpoints, input, boosted] = lists;

    return isMode(mode) &&
        typeof day === "string" &&
        DAY.test(day) &&
        [at, from, to, xp, coins].every(isNumber) &&
        [ms, goal].every((value) => value === null || isNumber(value)) &&
        [slips, splits, learned, checkpoints].every(isNumbers) &&
        [earned, clean, aided, bonus].every(isSpans)
        ? ({
              id,
              mode,
              ...(input === "runway" ? { input } : {}),
              day,
              at,
              from,
              to,
              ms,
              slips,
              splits,
              goal,
              earned,
              clean,
              aided,
              bonus,
              learned,
              checkpoints,
              xp,
              coins,
              ...readBoosted(boosted),
          } as Run)
        : null;
}

function readBoosted(value: unknown): { boosted?: Boosted } {
    if (!Array.isArray(value)) {
        return {};
    }

    const [xp, coin] = value as unknown[];

    return { boosted: { ...(isNumber(xp) ? { xp } : {}), ...(isNumber(coin) ? { coin } : {}) } };
}

export function packPlans(plans: Plans): string {
    return JSON.stringify(plans);
}

/** Leaves out every chunk whose groups don't add up. */
export function unpackPlans(packed: unknown): Plans {
    const read = parse(packed);

    if (typeof read !== "object" || read === null || Array.isArray(read)) {
        return {};
    }

    return Object.fromEntries(
        Object.entries(read).filter(([chunk, plan]) => Number.isInteger(Number(chunk)) && isPlan(plan)),
    );
}

function parse(text: unknown): unknown {
    try {
        return typeof text === "string" ? JSON.parse(text) : null;
    } catch {
        return null;
    }
}

function isMode(value: unknown): value is Mode {
    return MODES.some((mode) => mode === value);
}

function isNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value);
}

function isNumbers(value: unknown): value is number[] {
    return Array.isArray(value) && value.every(isNumber);
}

function isSpans(value: unknown): value is Span[] {
    return Array.isArray(value) && value.every((span) => isNumbers(span) && span.length === 2);
}

function isPlan(value: unknown): value is Plan {
    return (
        Array.isArray(value) &&
        value.every(
            (sizes) => isNumbers(sizes) && sizes.every((size) => Number.isInteger(size) && size > 0),
        ) &&
        value.flat().reduce((sum: number, size: number) => sum + size, 0) === CHUNK
    );
}
