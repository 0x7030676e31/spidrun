import { MEDALS, type MedalId } from "@spidrun/core";

import type { Shareable } from "./card";

/** Everything has a fixed top, so a larger number never looks like less. */
const MOST_DAYS = 365;
const MOST_LEVELS = 100;

/** The first steps count the most. */
const early = (n: number, most: number): number => Math.min(1, Math.log1p(n) / Math.log1p(most));
const ofMedal = (medal: MedalId): number => (MEDALS.findIndex(({ id }) => id === medal) + 1) / MEDALS.length;

/** How many digits it is about. Null when it is about something else. */
export function digitsIn(what: Shareable): number | null {
    switch (what.kind) {
        case "run":
        case "totals":
            return what.digits;
        case "me":
            return what.best || what.learned;
        default:
            return null;
    }
}

/** From 0 to 1: how much there is behind what has no digits. It is only felt; the words say it. */
export function progressOf(what: Shareable): number {
    switch (what.kind) {
        case "streak":
            return early(what.days, MOST_DAYS);
        case "level":
            return early(what.level, MOST_LEVELS);
        case "medal":
            return ofMedal(what.medal);
        case "raises":
            return ofMedal(what.raises.at(-1)?.to ?? "bronze");
        default:
            return 0;
    }
}
