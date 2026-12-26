import { MEDALS, type MedalId } from "@spidrun/core";

import type { Shareable } from "./card";

/** Everything has a fixed top, so a larger number never looks like less. */
const MOST_DIGITS = 100_000;
const FEW_DIGITS = 10;
const MOST_DAYS = 365;
const MOST_LEVELS = 100;

const within = (share: number): number => Math.min(1, Math.max(0, share));
/** The first steps count the most. */
const early = (n: number, most: number): number => within(Math.log1p(n) / Math.log1p(most));
const ofDigits = (n: number): number =>
    within(Math.log(Math.max(n, FEW_DIGITS) / FEW_DIGITS) / Math.log(MOST_DIGITS / FEW_DIGITS));
const ofMedal = (medal: MedalId): number => (MEDALS.findIndex(({ id }) => id === medal) + 1) / MEDALS.length;

/** From 0 to 1: how much there is behind what is shared. It is only felt; the words say it. */
export function progressOf(what: Shareable): number {
    switch (what.kind) {
        case "run":
        case "totals":
            return ofDigits(what.digits);
        case "me":
            return ofDigits(what.best || what.learned);
        case "streak":
            return early(what.days, MOST_DAYS);
        case "level":
            return early(what.level, MOST_LEVELS);
        case "medal":
            return ofMedal(what.medal);
        case "raises":
            return ofMedal(what.raises.at(-1)?.to ?? "bronze");
    }
}
