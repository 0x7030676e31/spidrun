import { MOST_GOAL, nextGoal } from "@spidrun/core";

import { count } from "../../lib/format";
import type { Seen } from "./journeyMap";
import { landOf } from "./lands";

const lower = (name: string): string => name.charAt(0).toLowerCase() + name.slice(1);

/** What comes after a goal that was reached. */
function nextWords({ trip }: Seen, best: number): string {
    if (trip.goal >= MOST_GOAL) {
        return "That's every digit in the app.";
    }

    const land = landOf(nextGoal(best, MOST_GOAL));

    return land === trip.land ? "The road goes on." : `Next: ${lower(land.name)}`;
}

/** What the map shows, in words: how far it still is, and how far it was. */
export function wordsOf(seen: Seen, best: number): [title: string, text: string] {
    const { trip, digits } = seen;

    if (digits >= trip.goal) {
        return [`You reached ${count(trip.goal)}!`, nextWords(seen, best)];
    }

    const next = trip.stops.find((stop) => stop > digits);

    return [
        next === undefined
            ? `${count(trip.goal - digits)} to your goal`
            : `${count(next - digits)} to the next stop`,
        `${count(digits)} of ${count(trip.goal)} digits`,
    ];
}

/** The stops a run got past, as something to be glad about. Empty without any. */
export function passedWords(passed: readonly number[]): string {
    return passed.length === 0
        ? ""
        : `You passed ${passed.length > 2 ? `${passed.length} stops` : passed.map(count).join(" and ")}!`;
}
