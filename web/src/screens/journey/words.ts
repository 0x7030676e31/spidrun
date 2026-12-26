import { count } from "../../lib/format";

/** What of the way to the goal is learned already. Empty when that is nothing. */
export function knownWords(best: number, learned: number, goal: number): string {
    const more = learned - best;

    if (more <= 0 || best >= goal) {
        return "";
    }

    if (learned >= goal) {
        return "You already know every digit on the way.";
    }

    const which = best === 0 ? "first" : "next";

    return more === 1
        ? `You already know the ${which} digit.`
        : `You already know the ${which} ${count(more)}.`;
}
