import type { Quest, QuestKind } from "@spidrun/core";
import type { JSX } from "solid-js";

import {
    AgainIcon,
    BlanksIcon,
    BoltIcon,
    BookIcon,
    KeysIcon,
    MapIcon,
    RowIcon,
    TargetIcon,
    TrophyIcon,
} from "../ui/icons";
import { count } from "./format";
import { BEAT, OWN } from "./tones";

interface Look {
    name: (target: number) => string;
    color: string;
    icon: () => JSX.Element;
}

export const QUEST_LOOK: Record<QuestKind, Look> = {
    learn: { name: (n) => `Learn ${count(n)} new digits`, color: OWN, icon: BookIcon },
    digits: { name: (n) => `Type ${count(n)} digits from memory`, color: OWN, icon: KeysIcon },
    run: {
        name: (n) => `Reach ${count(n)} in one run`,
        color: BEAT,
        icon: () => TrophyIcon({ plain: true }),
    },
    mercy: { name: (n) => `Reach ${count(n)} in No Mercy`, color: BEAT, icon: TargetIcon },
    row: { name: (n) => `${count(n)} in a row, no mistakes`, color: BEAT, icon: RowIcon },
    speed: { name: (n) => `Type 100 digits in ${n} seconds`, color: BEAT, icon: BoltIcon },
    review: {
        name: (n) => `Finish ${n} ${n === 1 ? "review" : "reviews"}`,
        color: OWN,
        icon: AgainIcon,
    },
    sequence: {
        name: (n) => `Get ${count(n)} sequences right first try`,
        color: OWN,
        icon: BlanksIcon,
    },
    chunks: { name: (n) => `Type ${n} whole chunks`, color: OWN, icon: MapIcon },
};

/** Those about learning first, then those about beating a number, so each color stands together. */
export const inColors = <Q extends Pick<Quest, "kind">>(quests: readonly Q[]): readonly Q[] =>
    [...quests].sort((a, b) => Number(isRecord(a)) - Number(isRecord(b)));

const isRecord = ({ kind }: Pick<Quest, "kind">): boolean => QUEST_LOOK[kind].color === BEAT;

export const questName = ({ kind, target }: Pick<Quest, "kind" | "target">): string =>
    QUEST_LOOK[kind].name(target);

/** "120 / 200", or the best time so far. */
export function questPlace({ kind, now, target }: Quest): string {
    return kind === "speed"
        ? now === 0
            ? "No time yet"
            : `Best ${count(now)} s`
        : `${count(now)} / ${count(target)}`;
}
