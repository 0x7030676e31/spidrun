import type { DayKey } from "@spidrun/core";

/** `full` is a streak day in a week of seven. */
export type Mark = "full" | "done" | "played" | "none" | "future";

export const MARK_WORDS: Record<Mark, string> = {
    full: "streak day",
    done: "streak day",
    played: "played, goal not reached",
    none: "nothing typed",
    future: "still to come",
};

export type MarkOf = (day: DayKey) => Mark;
