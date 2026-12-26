import { type Achievement, claimable, nextStep, stepShare, type TrackId } from "@spidrun/core";
import type { JSX } from "solid-js";

import {
    AgainIcon,
    BoltIcon,
    BookIcon,
    HeartIcon,
    HourglassIcon,
    KeysIcon,
    PinIcon,
    RowIcon,
    SparkIcon,
    SunIcon,
    TrophyIcon,
} from "../ui/icons";
import { count } from "./format";
import { BEAT, OWN } from "./tones";

interface Look {
    name: string;
    about: string;
    color: string;
    icon: () => JSX.Element;
}

export const TRACK_LOOK: Record<TrackId, Look> = {
    digits: {
        name: "Digits typed",
        about: "Every digit you type from memory, in any mode.",
        color: OWN,
        icon: KeysIcon,
    },
    chunks: {
        name: "Chunks learned",
        about: "A chunk is 100 digits of pi, learned on the path.",
        color: OWN,
        icon: BookIcon,
    },
    reviews: {
        name: "Reviews done",
        about: "Finish a review of a chunk that's due.",
        color: OWN,
        icon: AgainIcon,
    },
    kept: {
        name: "Still there",
        about: "Chunks typed without a mistake after 30 days or more away from them.",
        color: OWN,
        icon: HourglassIcon,
    },
    places: {
        name: "Any place",
        about: "Different places in Sequences you got right the first time.",
        color: OWN,
        icon: PinIcon,
    },
    day: {
        name: "Most in a day",
        about: "The most digits you've typed from memory in one day.",
        color: OWN,
        icon: SunIcon,
    },
    run: {
        name: "Longest run",
        about: "The furthest you've got from digit 1, in Ranked or No Mercy.",
        color: BEAT,
        icon: () => TrophyIcon({ plain: true }),
    },
    mercy: {
        name: "No Mercy run",
        about: "The furthest you've got in No Mercy, where one mistake ends it.",
        color: BEAT,
        icon: HeartIcon,
    },
    row: {
        name: "Without a mistake",
        about: "The most digits you've typed in a row, in any mode.",
        color: BEAT,
        icon: RowIcon,
    },
    thousands: {
        name: "Clean thousands",
        about: "Digits 1 to 1,000, 1,001 to 2,000 and so on, each typed in one go without a mistake.",
        color: BEAT,
        icon: SparkIcon,
    },
    speed: {
        name: "Fastest 100",
        about: "Your fastest 100 digits in a row. Reviews don't count.",
        color: BEAT,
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
