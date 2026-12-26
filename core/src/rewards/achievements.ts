import { isRanked, type Run } from "../account/run";
import { digitsIn } from "../days/dayLog";
import type { DayKey } from "../util/day";
import { chestItem, type Tier } from "./chests";
import type { Entry, Ledger } from "./ledger";
import { placesIn, quickestIn, rowIn } from "./quests";
import { type ItemId, wearItem } from "./wardrobe";

/** One target of an achievement and what reaching it pays, once. */
export interface Target {
    at: number;
    coins?: number;
    chest?: Tier;
    item?: ItemId;
}

interface Track {
    id: string;
    group: "learning" | "records";
    /** The lower the better, in ms. */
    isTime?: boolean;
    steps: readonly Target[];
}

/** Only things that no other page pays for, so no streaks, levels or medals. */
export const TRACKS = [
    {
        id: "digits",
        group: "learning",
        steps: [
            { at: 250, coins: 25 },
            { at: 1000, coins: 25 },
            { at: 5000, coins: 50 },
            { at: 25_000, chest: "silver" },
            { at: 100_000, chest: "gold" },
            { at: 500_000, coins: 250, chest: "gold" },
            { at: 1_000_000, coins: 500, chest: "prism" },
        ],
    },
    {
        id: "chunks",
        group: "learning",
        steps: [
            { at: 1, coins: 25 },
            { at: 5, coins: 50 },
            { at: 10, item: "grad" },
            { at: 25, coins: 100, chest: "silver" },
            { at: 50, coins: 250, chest: "gold" },
            { at: 100, coins: 500, chest: "prism" },
            { at: 250, coins: 500, chest: "prism" },
            { at: 500, coins: 1000, chest: "prism" },
            { at: 1000, coins: 2500, chest: "crown" },
        ],
    },
    {
        id: "reviews",
        group: "learning",
        steps: [
            { at: 1, coins: 25 },
            { at: 10, coins: 50 },
            { at: 50, chest: "silver" },
            { at: 150, chest: "gold" },
            { at: 365, coins: 250, chest: "gold" },
            { at: 1000, coins: 500, chest: "prism" },
            { at: 2000, coins: 1000, chest: "prism" },
        ],
    },
    {
        id: "kept",
        group: "learning",
        steps: [
            { at: 1, coins: 50 },
            { at: 5, chest: "silver" },
            { at: 15, chest: "gold" },
            { at: 40, coins: 250, chest: "gold" },
            { at: 100, coins: 500, chest: "prism" },
        ],
    },
    {
        id: "places",
        group: "learning",
        steps: [
            { at: 25, coins: 25 },
            { at: 100, coins: 50 },
            { at: 250, chest: "silver" },
            { at: 1000, coins: 250, chest: "gold" },
        ],
    },
    {
        id: "day",
        group: "learning",
        steps: [
            { at: 250, coins: 25 },
            { at: 1000, coins: 50 },
            { at: 2500, chest: "silver" },
            { at: 5000, chest: "gold" },
            { at: 10_000, coins: 250, chest: "gold" },
        ],
    },
    {
        id: "run",
        group: "records",
        steps: [
            { at: 100, coins: 25 },
            { at: 250, coins: 50 },
            { at: 500, chest: "silver" },
            { at: 1000, coins: 100, chest: "gold" },
            { at: 2500, chest: "prism" },
            { at: 5000, item: "crown" },
            { at: 10_000, coins: 1000, chest: "crown" },
            { at: 25_000, coins: 1500, chest: "crown" },
            { at: 50_000, coins: 2500, chest: "crown" },
        ],
    },
    {
        id: "mercy",
        group: "records",
        steps: [
            { at: 50, coins: 25 },
            { at: 100, coins: 50 },
            { at: 250, chest: "silver" },
            { at: 500, chest: "gold" },
            { at: 1000, coins: 250, chest: "prism" },
            { at: 2500, coins: 500, chest: "prism" },
        ],
    },
    {
        id: "row",
        group: "records",
        steps: [
            { at: 50, coins: 25 },
            { at: 100, coins: 50 },
            { at: 250, chest: "plain" },
            { at: 500, chest: "silver" },
            { at: 1000, coins: 100, chest: "gold" },
            { at: 2500, chest: "prism" },
        ],
    },
    {
        id: "thousands",
        group: "records",
        steps: [
            { at: 1, coins: 100, chest: "gold" },
            { at: 3, coins: 250, chest: "prism" },
            { at: 10, coins: 1000, chest: "crown" },
        ],
    },
    {
        id: "speed",
        group: "records",
        isTime: true,
        steps: [
            { at: 60_000, coins: 25 },
            { at: 45_000, coins: 50 },
            { at: 35_000, chest: "plain" },
            { at: 28_000, chest: "silver" },
            { at: 22_000, chest: "gold" },
            { at: 17_000, chest: "prism" },
            { at: 14_000, coins: 250, chest: "prism" },
            { at: 12_000, coins: 500, chest: "prism" },
        ],
    },
] as const satisfies readonly Track[];

export type TrackId = (typeof TRACKS)[number]["id"];

export interface AchievementStep extends Target {
    reached: boolean;
    claimed: boolean;
}

export interface Achievement {
    id: TrackId;
    group: Track["group"];
    /** Digits, chunks, reviews, places, thousands, or ms for a hundred digits. Null without a time. */
    now: number | null;
    steps: readonly AchievementStep[];
}

/** Everything the values follow from that is worked out elsewhere already. */
interface Known {
    learned: number;
    /** Finished reviews of chunks that were due. */
    reviews: number;
    /** Chunks that were still known after a long time without them. */
    kept: number;
}

const most = (values: Iterable<number>): number => {
    let top = 0;

    for (const value of values) {
        top = Math.max(top, value);
    }

    return top;
};

function busiestDay(runs: readonly Run[]): number {
    const days = new Map<DayKey, number>();

    for (const run of runs) {
        days.set(run.day, (days.get(run.day) ?? 0) + digitsIn(run));
    }

    return most(days.values());
}

const THOUSAND = 1000;

/** Different stretches from digit 1 to 1,000, from 1,001 to 2,000 and so on that were typed whole without a mistake. */
function thousandsIn(runs: readonly Run[]): number {
    const done = new Set<number>();

    for (const [from, to] of runs.flatMap((run) => run.clean)) {
        for (let nth = Math.ceil((from - 1) / THOUSAND); (nth + 1) * THOUSAND <= to; nth++) {
            done.add(nth);
        }
    }

    return done.size;
}

const stepId = (track: TrackId, { at }: Target): string => `feat:${track}:${at}`;

export function achievementsOf(
    runs: readonly Run[],
    ledger: Ledger,
    { learned, reviews, kept }: Known,
): Achievement[] {
    const furthest = (of: (run: Run) => boolean): number => most(runs.filter(of).map((run) => run.to));
    const now: Record<TrackId, number | null> = {
        digits: runs.reduce((sum, run) => sum + digitsIn(run), 0),
        chunks: learned,
        reviews,
        kept,
        places: placesIn(runs),
        day: busiestDay(runs),
        run: furthest((run) => isRanked(run.mode)),
        mercy: furthest((run) => run.mode === "mercy"),
        row: rowIn(runs),
        thousands: thousandsIn(runs),
        speed: quickestIn(runs),
    };
    const tracks: readonly (Track & { id: TrackId })[] = TRACKS;

    return tracks.map(({ id, group, isTime, steps }) => {
        const value = now[id];

        return {
            id,
            group,
            now: value,
            steps: steps.map((step) => ({
                ...step,
                reached: value !== null && (isTime ? value <= step.at : value >= step.at),
                claimed: ledger.has(stepId(id, step)),
            })),
        };
    });
}

/** Reached, and not taken yet. */
export const claimable = ({ steps }: Achievement): AchievementStep[] =>
    steps.filter(({ reached, claimed }) => reached && !claimed);

/** What the player is working on, or null when every step is reached. */
export const nextStep = ({ steps }: Achievement): AchievementStep | null =>
    steps.find(({ reached }) => !reached) ?? null;

/** How far to the next step, from 0 to 1. */
export function stepShare(achievement: Achievement): number {
    const { id, now } = achievement;
    const next = nextStep(achievement);

    if (next === null) {
        return 1;
    }

    return !now ? 0 : id === "speed" ? next.at / now : now / next.at;
}

/** One entry for each step, named after it, so none is paid twice. */
export const rewardsOf = (achievement: Achievement): Entry[] =>
    claimable(achievement).map((step) => ({
        id: stepId(achievement.id, step),
        kind: "claim",
        coins: step.coins ?? 0,
        items: [...(step.chest ? [chestItem(step.chest)] : []), ...(step.item ? [wearItem(step.item)] : [])],
    }));
