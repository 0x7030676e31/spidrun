import type { DayKey } from "@spidrun/core";

/** `full` is a streak day in a week of seven, and `frozen` a missed one that took a freeze. */
export type Mark = "full" | "done" | "frozen" | "played" | "none" | "future";

export const MARK_WORDS: Record<Mark, string> = {
    full: "streak day",
    done: "streak day",
    frozen: "streak frozen",
    played: "played, goal not reached",
    none: "nothing typed",
    future: "still to come",
};

export type MarkOf = (day: DayKey) => Mark;
