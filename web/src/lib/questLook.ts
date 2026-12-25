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

interface Look {
    name: (target: number) => string;
    /** Belongs to the kind, whatever color the player picked. */
    color: string;
    icon: () => JSX.Element;
}

export const QUEST_LOOK: Record<QuestKind, Look> = {
    learn: { name: (n) => `Learn ${count(n)} new digits`, color: "#a560ff", icon: BookIcon },
    digits: { name: (n) => `Type ${count(n)} digits from memory`, color: "#1cb0f6", icon: KeysIcon },
    run: {
        name: (n) => `Reach ${count(n)} in one run`,
        color: "#ffb000",
        icon: () => TrophyIcon({ plain: true }),
    },
    mercy: { name: (n) => `Reach ${count(n)} in No Mercy`, color: "#ff4b2b", icon: TargetIcon },
    row: { name: (n) => `${count(n)} in a row, no mistakes`, color: "#12aa96", icon: RowIcon },
    speed: { name: (n) => `Type 100 digits in ${n} seconds`, color: "#ff6fa8", icon: BoltIcon },
    review: {
        name: (n) => `Finish ${n} ${n === 1 ? "review" : "reviews"}`,
        color: "#58cc02",
        icon: AgainIcon,
    },
    sequence: {
        name: (n) => `Get ${count(n)} sequences right first try`,
        color: "#ee7d22",
        icon: BlanksIcon,
    },
    chunks: { name: (n) => `Type ${n} whole chunks`, color: "#7b8f9a", icon: MapIcon },
};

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

/** How wide a count is, in digits. The signs between them are about half as wide. */
const widthOf = (words: string): number => words.replace(/\D/g, "").length * 0.5 + words.length * 0.5;

/** Room for the longest count of a list, so that all its bars end in one line. */
export const countWidth = (quests: readonly Quest[]): JSX.CSSProperties => ({
    "--count-width": `${Math.max(...quests.flatMap((quest) => [quest, { ...quest, now: quest.target }].map((one) => widthOf(questPlace(one)))))}ch`,
});
