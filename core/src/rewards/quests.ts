import { isRanked, type Run } from "../account/run";
import { digitsIn } from "../days/dayLog";
import { CHUNK, chunkOf, chunkSpan } from "../learning/plan";
import { CHECKPOINT_EVERY, learningOf } from "../learning/progress";
import { dueOn, isReviewOf, recallOf } from "../learning/recall";
import { PROMPT } from "../session/drills";
import { SPLIT } from "../session/session";
import { addDays, type DayKey } from "../util/day";
import { fnv1a, mulberry32 } from "../util/rng";
import { covers, type Span, sizeOf, without } from "../util/span";
import { boostersOf } from "./boosters";
import { chestItem, type Tier } from "./chests";
import type { Entry, Ledger } from "./ledger";
import {
    type Form,
    QUEST_KINDS,
    QUEST_LEVELS,
    type QuestKind,
    type QuestLevel,
    questTargets,
} from "./questTargets";

/** A quest as it was given. */
interface Given {
    kind: QuestKind;
    target: number;
    /** For reviews: the chunks that were due when the day began. Only these count. */
    due: readonly number[];
    /** Only runs finished after this moment count, as it took another one's place then. */
    since: number;
}

export interface Quest {
    id: string;
    day: DayKey;
    level: QuestLevel;
    kind: QuestKind;
    /** Digits, places, chunks, reviews, or seconds for a hundred digits. */
    target: number;
    /** In the same unit; for seconds the best of the day so far, 0 without one. Never past the target. */
    now: number;
    /** From 0 to 1. */
    share: number;
    done: boolean;
    claimed: boolean;
    /** What it pays: coins, twice as many when a booster was on as it was finished, or a chest. */
    coins: number;
    chest: Tier | null;
}

/** What finishing one pays, without a booster. */
const PAY: Record<QuestLevel, { coins: number; chest: Tier | null }> = {
    easy: { coins: 25, chest: null },
    medium: { coins: 0, chest: "plain" },
    hard: { coins: 0, chest: "silver" },
};

const FIRST_DAY: Record<QuestLevel, Pick<Given, "kind" | "target">> = {
    easy: { kind: "learn", target: 25 },
    medium: { kind: "digits", target: 200 },
    hard: { kind: "run", target: 50 },
};
/** Kinds that take a good run. They never fill all three places. */
const DARING: ReadonlySet<QuestKind> = new Set(["run", "mercy", "row", "speed"]);
const MOST_DARING = 2;
/** Slips a chunk may have and still count. */
const CHUNK_SLIPS = 2;
/** Days played that "best" and "usual" look back on. */
const BEST_OF = 30;
const USUAL_OF = 14;
/** Days with quests that a finished one can still be claimed from. */
const CLAIMABLE = 30;
/** Each swap after the day's free one costs this much more than the one before. */
const SWAP_COST = 10;

const total = (spans: readonly Span[]): number => spans.reduce((sum, span) => sum + sizeOf(span), 0);
const most = (values: readonly number[]): number => values.reduce((a, b) => Math.max(a, b), 0);

/** The longest stretch that follows in pi and was typed without a slip. */
export const rowIn = (runs: readonly Run[]): number => most(runs.flatMap((run) => run.clean.map(sizeOf)));

/** The fastest hundred digits in a row, in ms, without a Peek. */
export function quickestIn(runs: readonly Run[]): number | null {
    const times = runs.flatMap((run) => {
        const start = Math.min(...[...run.earned, ...run.aided].map(([from]) => from));

        return run.splits.filter((_, i) => {
            const span: Span = [start + i * SPLIT, start + (i + 1) * SPLIT - 1];

            return total(without(span, run.aided)) === SPLIT;
        });
    });

    return times.length > 0 ? Math.min(...times) : null;
}

/** What a run taught. A digit can be in more than one of them. */
const taughtBy = (run: Run): Span[] => [...run.bonus, ...run.learned.map(chunkSpan)];

/** Digits learned for the first time. Showing what was known before isn't learning it. */
function newIn(runs: readonly Run[], before: readonly Run[]): number {
    const known = before.flatMap(taughtBy);
    let digits = 0;

    for (const run of runs) {
        for (const span of taughtBy(run)) {
            digits += run.mode === "place" ? 0 : total(without(span, known));
            known.push(span);
        }
    }

    return digits;
}

/** The chunks that were typed whole in one go with few slips. */
function chunksIn(runs: readonly Run[]): Set<number> {
    const chunks = new Set<number>();

    for (const { earned, slips } of runs) {
        for (const [from, to] of earned) {
            for (let chunk = chunkOf(from + CHUNK - 1); chunkSpan(chunk)[1] <= to; chunk++) {
                const span = chunkSpan(chunk);

                if (slips.filter((at) => covers(span, [at, at])).length <= CHUNK_SLIPS) {
                    chunks.add(chunk);
                }
            }
        }
    }

    return chunks;
}

/** Due chunks whose review got through all of the chunk. */
const reviewsIn = (runs: readonly Run[], due: readonly number[]): number =>
    due.filter((chunk) => runs.some((run) => isReviewOf(run, chunk))).length;

/** Different places that were right the first time. A slip or a Peek leaves less than the whole prompt clean. */
export const placesIn = (runs: readonly Run[]): number =>
    new Set(
        runs
            .filter((run) => run.mode === "sequence")
            .flatMap((run) => run.clean.filter((span) => sizeOf(span) === PROMPT).map(([from]) => from)),
    ).size;

function reached({ kind, due }: Given, runs: readonly Run[], before: readonly Run[]): number {
    const furthest = (of: (run: Run) => boolean): number => most(runs.filter(of).map((run) => run.to));

    switch (kind) {
        case "learn":
            return newIn(runs, before);
        case "digits":
            return runs.reduce((sum, run) => sum + digitsIn(run), 0);
        case "run":
            return furthest((run) => isRanked(run.mode));
        case "mercy":
            return furthest((run) => run.mode === "mercy");
        case "row":
            return rowIn(runs);
        case "speed":
            return Math.ceil((quickestIn(runs) ?? 0) / 1000);
        case "review":
            return reviewsIn(runs, due);
        case "sequence":
            return placesIn(runs);
        case "chunks":
            return chunksIn(runs).size;
    }
}

const isDone = ({ kind, target }: Given, at: number): boolean =>
    kind === "speed" ? at > 0 && at <= target : at >= target;

/** Every run on its day, and all from before a day, each looked up once. */
class Diary {
    private readonly days = new Map<DayKey, Run[]>();

    constructor(private readonly runs: readonly Run[]) {
        for (const run of [...runs].sort((a, b) => a.at - b.at)) {
            this.days.set(run.day, [...(this.days.get(run.day) ?? []), run]);
        }
    }

    on(day: DayKey): readonly Run[] {
        return this.days.get(day) ?? [];
    }

    before(day: DayKey): Run[] {
        return this.runs.filter((run) => run.day < day);
    }

    /** The last days that something was played on, oldest first. */
    last(count: number, day: DayKey): (readonly Run[])[] {
        return [...this.days.keys()]
            .filter((other) => other < day)
            .sort()
            .slice(-count)
            .map((other) => this.on(other));
    }
}

function middle(values: readonly number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    const at = (sorted.length - 1) / 2;

    return ((sorted[Math.floor(at)] ?? 0) + (sorted[Math.ceil(at)] ?? 0)) / 2;
}

function formOn(diary: Diary, day: DayKey): { form: Form; due: number[] } {
    const before = diary.before(day);
    const recent = diary.last(BEST_OF, day).flat();
    const { learned, checkpoints } = learningOf(before);
    const due = recallOf(before)
        .chunks.filter((one) => dueOn(one, day))
        .map(({ chunk }) => chunk);
    const next: Span = [chunkSpan(learned + 1)[0], chunkSpan((checkpoints + 1) * CHECKPOINT_EVERY)[1]];

    return {
        due,
        form: {
            learned: learned * CHUNK,
            fresh: sizeOf(next) > 0 ? total(without(next, before.flatMap(taughtBy))) : 0,
            usual: middle(
                diary.last(USUAL_OF, day).map((runs) => runs.reduce((sum, run) => sum + digitsIn(run), 0)),
            ),
            best: most(recent.filter((run) => isRanked(run.mode)).map((run) => run.to)),
            mercy: most(recent.filter((run) => run.mode === "mercy").map((run) => run.to)),
            row: rowIn(recent),
            quick: quickestIn(recent),
            due: due.length,
        },
    };
}

const DRAWN = "quests:";
const drawnId = (day: DayKey): string => DRAWN + day;
const swapId = (day: DayKey, nth: number): string => `reroll:${day}:${nth}`;

const packGiven = ({ kind, target, due }: Given): string =>
    [kind, target, ...(kind === "review" ? [due.join(",")] : [])].join(":");

function readGiven(item: string | undefined, since = 0): Given | null {
    const [name, target, due] = item?.split(":") ?? [];
    const kind = QUEST_KINDS.find((one) => one === name);

    return kind && Number(target) > 0
        ? { kind, target: Number(target), due: due ? due.split(",").map(Number) : [], since }
        : null;
}

type Three = Record<QuestLevel, Given>;

const isTooDaring = (kinds: readonly QuestKind[]): boolean =>
    kinds.filter((kind) => DARING.has(kind)).length > MOST_DARING;

/** The three of a day, always the same ones for the same runs before it. */
function draw(diary: Diary, day: DayKey, before: Three | null): Three {
    const given = (kind: QuestKind, target: number, due: readonly number[] = []): Given => ({
        kind,
        target,
        due: kind === "review" ? due : [],
        since: 0,
    });

    if (diary.before(day).length === 0) {
        const { easy, medium, hard } = FIRST_DAY;

        return {
            easy: given(easy.kind, easy.target),
            medium: given(medium.kind, medium.target),
            hard: given(hard.kind, hard.target),
        };
    }

    const { form, due } = formOn(diary, day);
    const targets = questTargets(form);
    const offered = QUEST_LEVELS.map((_, level) =>
        QUEST_KINDS.filter((kind) => targets[kind][level] !== null),
    );
    const [easy = [], medium = [], hard = []] = offered;
    let sets: QuestKind[][] = [];
    let least = Number.POSITIVE_INFINITY;

    for (const a of easy) {
        for (const b of medium) {
            for (const c of hard) {
                const kinds = [a, b, c];

                if (new Set(kinds).size < kinds.length || isTooDaring(kinds)) {
                    continue;
                }

                const again = QUEST_LEVELS.filter((level, i) => before?.[level].kind === kinds[i]).length;

                if (again < least) {
                    least = again;
                    sets = [];
                }

                if (again === least) {
                    sets.push(kinds);
                }
            }
        }
    }

    const random = mulberry32(fnv1a(drawnId(day)));
    const [a = "learn", b = "digits", c = "run"] = sets[Math.floor(random() * sets.length)] ?? [];

    return {
        easy: given(a, targets[a][0] ?? FIRST_DAY.easy.target, due),
        medium: given(b, targets[b][1] ?? FIRST_DAY.medium.target, due),
        hard: given(c, targets[c][2] ?? FIRST_DAY.hard.target, due),
    };
}

function savedDraw(ledger: Ledger, day: DayKey): Three | null {
    const items = ledger.get(drawnId(day))?.items ?? [];
    const [easy, medium, hard] = items.map((item) => readGiven(item));

    return easy && medium && hard ? { easy, medium, hard } : null;
}

/** The swaps of a day in order. */
function swapsOn(ledger: Ledger, day: DayKey): { level: QuestLevel; given: Given }[] {
    const swaps: { level: QuestLevel; given: Given }[] = [];

    for (let nth = 1; ; nth++) {
        const [name, item, since] = ledger.get(swapId(day, nth))?.items ?? [];
        const level = QUEST_LEVELS.find((one) => one === name);
        const given = readGiven(item, Number(since));

        if (!level || !given) {
            return swaps;
        }

        swaps.push({ level, given });
    }
}

function withSwaps(ledger: Ledger, day: DayKey, drawn: Three): Three {
    const three = { ...drawn };

    for (const { level, given } of swapsOn(ledger, day)) {
        three[level] = given;
    }

    return three;
}

function finalOn(ledger: Ledger, day: DayKey): Three | null {
    const drawn = savedDraw(ledger, day);

    return drawn && withSwaps(ledger, day, drawn);
}

const drawnOn = (diary: Diary, ledger: Ledger, day: DayKey): Three =>
    savedDraw(ledger, day) ?? draw(diary, day, finalOn(ledger, addDays(day, -1)));

/** Whether the run that finished it had double coins on. A booster started after that changes nothing. */
function wasDoubled(given: Given, runs: readonly Run[], before: readonly Run[]): boolean {
    return (
        runs.some((run) => run.boosted?.coin !== undefined) &&
        runs.find((_, i) => isDone(given, reached(given, runs.slice(0, i + 1), before)))?.boosted?.coin !==
            undefined
    );
}

/** `isOn` says that coins would be doubled right now. */
function questFrom(
    diary: Diary,
    ledger: Ledger,
    day: DayKey,
    level: QuestLevel,
    given: Given,
    isOn: boolean,
): Quest {
    const { kind, target, since } = given;
    const runs = diary.on(day);
    const counted = runs.filter((run) => run.at > since);
    const before = kind === "learn" ? [...diary.before(day), ...runs.filter((run) => run.at <= since)] : [];
    const at = reached(given, counted, before);
    const done = isDone(given, at);
    const isDoubled = done ? wasDoubled(given, counted, before) : isOn;
    const id = `quest:${day}:${level}`;

    return {
        id,
        day,
        level,
        kind,
        target,
        now: kind === "speed" ? at : Math.min(at, target),
        share: done ? 1 : at === 0 ? 0 : kind === "speed" ? target / at : at / target,
        done,
        claimed: ledger.has(id),
        coins: PAY[level].coins * (isDoubled ? 2 : 1),
        chest: PAY[level].chest,
    };
}

const questsOn = (diary: Diary, ledger: Ledger, day: DayKey, three: Three, isOn: boolean): Quest[] =>
    QUEST_LEVELS.map((level) => questFrom(diary, ledger, day, level, three[level], isOn));

export interface Quests {
    /** Easy, medium and hard. */
    today: readonly Quest[];
    /** Finished on a day before and not claimed yet, oldest first. */
    earlier: readonly Quest[];
}

/** Worked out from the runs, like everything else; the ledger only says which quests they were and what was claimed. */
export function questsOf(runs: readonly Run[], ledger: Ledger, today: DayKey): Quests {
    const diary = new Diary(runs);
    const isOn = boostersOf(runs, ledger).left.coin > 0;
    const days = [...ledger.keys()]
        .filter((id) => id.startsWith(DRAWN))
        .map((id) => id.slice(DRAWN.length))
        .filter((day) => day < today)
        .sort()
        .slice(-CLAIMABLE);

    return {
        today: questsOn(diary, ledger, today, withSwaps(ledger, today, drawnOn(diary, ledger, today)), isOn),
        earlier: days.flatMap((day) => {
            const three = finalOn(ledger, day);

            return three
                ? QUEST_LEVELS.filter((level) => !ledger.has(`quest:${day}:${level}`))
                      .map((level) => questFrom(diary, ledger, day, level, three[level], isOn))
                      .filter((quest) => quest.done)
                : [];
        }),
    };
}

/** Writes down the quests of a day, so they stay the same whatever another device adds to the days before. */
export function drawOf(runs: readonly Run[], ledger: Ledger, day: DayKey): Entry | null {
    if (ledger.has(drawnId(day))) {
        return null;
    }

    const three = drawnOn(new Diary(runs), ledger, day);

    return {
        id: drawnId(day),
        kind: "claim",
        coins: 0,
        items: QUEST_LEVELS.map((level) => packGiven(three[level])),
    };
}

export const claimOf = ({ id, coins, chest }: Pick<Quest, "id" | "coins" | "chest">): Entry => ({
    id,
    kind: "claim",
    coins,
    items: chest ? [chestItem(chest)] : [],
});

/** What would take a quest's place. */
export interface Swap {
    kind: QuestKind;
    target: number;
    /** In coins; the first of a day is free. */
    cost: number;
    /** `at` is the moment it is taken. What was typed before doesn't count for it. */
    entry: (at: number) => Entry;
}

/**
 * The quest that comes instead of an unfinished one of today. It stays the same until it is taken, however often it is
 * looked at. Null when no kind is left that wasn't there today.
 */
export function swapFor(runs: readonly Run[], ledger: Ledger, quest: Quest): Swap | null {
    const { day, level } = quest;

    if (quest.done || quest.claimed) {
        return null;
    }

    const diary = new Diary(runs);
    const drawn = drawnOn(diary, ledger, day);
    const swaps = swapsOn(ledger, day);
    const three = withSwaps(ledger, day, drawn);
    const shown = new Set(
        [...QUEST_LEVELS.map((one) => drawn[one]), ...swaps.map(({ given }) => given)].map(
            ({ kind }) => kind,
        ),
    );
    const others = QUEST_LEVELS.filter((one) => one !== level).map((one) => three[one].kind);
    const { form, due } = formOn(diary, day);
    const targets = questTargets(form);
    const at = QUEST_LEVELS.indexOf(level);
    const possible = QUEST_KINDS.filter(
        (kind) => !shown.has(kind) && targets[kind][at] !== null && !isTooDaring([...others, kind]),
    );
    const yesterday = finalOn(ledger, addDays(day, -1))?.[level].kind;
    const fresh = possible.filter((kind) => kind !== yesterday);
    const choices = fresh.length > 0 ? fresh : possible;
    const nth = swaps.length + 1;
    const random = mulberry32(fnv1a(`${swapId(day, nth)}:${level}`));
    const kind = choices[Math.floor(random() * choices.length)];
    const target = kind && targets[kind][at];

    if (!kind || !target) {
        return null;
    }

    const cost = SWAP_COST * (nth - 1);

    return {
        kind,
        target,
        cost,
        entry: (moment) => ({
            id: swapId(day, nth),
            kind: "buy",
            coins: cost === 0 ? 0 : -cost,
            items: [level, packGiven({ kind, target, due, since: 0 }), String(moment)],
        }),
    };
}
