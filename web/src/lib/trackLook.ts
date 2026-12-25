import { type Achievement, claimable, nextStep, stepShare, type TrackId } from "@spidrun/core";
import type { JSX } from "solid-js";

import {
    AgainIcon,
    BoltIcon,
    BookIcon,
    HeartIcon,
    KeysIcon,
    RowIcon,
    SunIcon,
    TrophyIcon,
} from "../ui/icons";
import { count } from "./format";

interface Look {
    name: string;
    about: string;
    /** Belongs to the kind, whatever color the player picked. */
    color: string;
    icon: () => JSX.Element;
}

export const TRACK_LOOK: Record<TrackId, Look> = {
    digits: {
        name: "Digits typed",
        about: "Every digit you type from memory, in any mode.",
        color: "#1cb0f6",
        icon: KeysIcon,
    },
    chunks: {
        name: "Chunks learned",
        about: "A chunk is 100 digits of pi, learned on the path.",
        color: "#a560ff",
        icon: BookIcon,
    },
    reviews: {
        name: "Reviews done",
        about: "Finish a review of a chunk that's due.",
        color: "#58cc02",
        icon: AgainIcon,
    },
    day: {
        name: "Most in a day",
        about: "The most digits you've typed from memory in one day.",
        color: "#ffb000",
        icon: SunIcon,
    },
    run: {
        name: "Longest run",
        about: "The furthest you've got from digit 1, in Ranked or No Mercy.",
        color: "#1cb0f6",
        icon: () => TrophyIcon({ plain: true }),
    },
    mercy: {
        name: "No Mercy run",
        about: "The furthest you've got in No Mercy, where one mistake ends it.",
        color: "#ff4b2b",
        icon: HeartIcon,
    },
    row: {
        name: "Without a mistake",
        about: "The most digits you've typed in a row, in any mode.",
        color: "#58cc02",
        icon: RowIcon,
    },
    speed: {
        name: "Fastest 100",
        about: "Your fastest 100 digits in a row. Reviews don't count.",
        color: "#ffb000",
        icon: BoltIcon,
    },
};

/** Rounded up, so a time just over a target never looks like it. */
const seconds = (ms: number): string => `${Math.ceil(ms / 100) / 10} s`;

export const trackValue = (id: TrackId, value: number): string =>
    id === "speed" ? seconds(value) : count(value);

/** Large targets are written short, so a row never runs out of room. */
export const trackTarget = (id: TrackId, at: number): string =>
    id === "speed"
        ? seconds(at)
        : at >= 1_000_000
          ? `${at / 1_000_000}M`
          : at >= 100_000
            ? `${at / 1000}K`
            : count(at);

/** A step of an achievement that a session reached. */
export interface Reached {
    id: TrackId;
    at: number;
    /** How far it was before, from 0 to 1. */
    from: number;
}

/** The best step of every achievement that can be claimed now and couldn't before. */
export function reachedIn(before: readonly Achievement[], after: readonly Achievement[]): Reached[] {
    return after.flatMap((one) => {
        const was = before.find(({ id }) => id === one.id);
        const were = new Set(was && claimable(was).map(({ at }) => at));
        const best = claimable(one)
            .filter(({ at }) => !were.has(at))
            .at(-1);

        return best
            ? [{ id: one.id, at: best.at, from: was && nextStep(was)?.at === best.at ? stepShare(was) : 0 }]
            : [];
    });
}
