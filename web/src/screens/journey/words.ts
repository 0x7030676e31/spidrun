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

/** What the map shows, in words: how far the goal is, and how far the next checkpoint. */
export function wordsOf(seen: Seen, best: number): [title: string, text: string] {
    const { trip, digits } = seen;

    if (digits >= trip.goal) {
        return [`You reached ${count(trip.goal)}!`, nextWords(seen, best)];
    }

    const next = trip.stops.find((stop) => stop > digits);

    return [
        `${count(trip.goal - digits)} to your goal`,
        next === undefined ? "The flag is next" : `${count(next - digits)} to the next checkpoint`,
    ];
}
