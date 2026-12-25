import { describe, expect, test } from "vitest";

import {
    addDays,
    type Belongings,
    BOOSTS,
    boosterBuy,
    boosterOffer,
    boostersOf,
    type Chest,
    claimOf,
    drawOf,
    type Entry,
    type Form,
    itemOf,
    ledgerOf,
    levelCoins,
    levelPay,
    openingOf,
    overview,
    QUEST_KINDS,
    QUEST_LEVELS,
    type Quest,
    questsOf,
    questTargets,
    quickestIn,
    type Run,
    readEntry,
    rollChest,
    rollOf,
    type Span,
    swapFor,
    TIERS,
    type Tier,
    tierAfter,
    unownedOf,
} from "../src";

const TODAY = "2026-12-22";
const YESTERDAY = "2026-12-21";
let made = 0;

/** A clean ranked run to `to`, unless `over` says otherwise. */
function run(to: number, over: Partial<Run> = {}): Run {
    const spans: Span[] = [[over.from ?? 1, to]];
    made++;

    return {
        id: `run-${made}`,
        mode: "ranked",
        day: TODAY,
        at: made * 1000,
        from: 1,
        to,
        ms: 400 * to,
        slips: [],
        splits: [],
        goal: null,
        earned: spans,
        clean: spans,
        aided: [],
        bonus: [],
        learned: [],
        checkpoints: [],
        xp: 0,
        coins: 0,
        ...over,
    };
}

const chunksTo = (count: number): number[] => Array.from({ length: count }, (_, i) => i + 1);

/** Knows `chunks` since the day before yesterday. */
const knows = (chunks: number, over: Partial<Run> = {}): Run =>
    run(chunks * 100, {
        mode: "place",
        day: "2026-12-20",
        learned: chunksTo(chunks),
        checkpoints: chunksTo(Math.floor(chunks / 10)).map((n) => n - 1),
        ...over,
    });

/** A day whose quests are already written down. */
const drawn = (...items: string[]): Entry => ({ id: `quests:${TODAY}`, kind: "claim", coins: 0, items });

const today = (runs: readonly Run[], ...entries: Entry[]): readonly Quest[] =>
    questsOf(runs, ledgerOf(entries), TODAY).today;

/** How far a quest is with these runs; the other two don't matter. */
const nowAt = (item: string, runs: readonly Run[]): number =>
    today(runs, drawn("digits:1", item, "run:9999"))[1]?.now ?? -1;

const FORM: Form = {
    learned: 0,
    fresh: 100_000,
    usual: 0,
    best: 0,
    mercy: 0,
    row: 0,
    quick: 60_000,
    due: 1000,
};

describe("quest targets", () => {
    test("follow the examples they were agreed on", () => {
        const month = questTargets({ ...FORM, learned: 1700, usual: 900, best: 1842, mercy: 268, row: 410 });

        expect(month).toMatchObject({
            learn: [25, 50, 100],
            digits: [450, 900, 1300],
            run: [null, 1100, 1300],
            mercy: [null, 125, 200],
            row: [100, 200, 300],
            sequence: [10, 20, 45],
            chunks: [2, 4, 6],
        });
    });

    test("never go down as more is learned, never get easier with the level, and stay within their limits", () => {
        const most: Partial<Record<string, number>> = {
            learn: 200,
            digits: 2500,
            run: 2000,
            mercy: 1200,
            row: 1000,
            review: 10,
            sequence: 60,
            chunks: 15,
        };
        let before = questTargets(FORM);

        for (let learned = 100; learned <= 100_000; learned += 100) {
            const now = questTargets({ ...FORM, learned });

            for (const kind of QUEST_KINDS.filter((one) => one !== "speed")) {
                const [easy, medium, hard] = now[kind];

                for (const [i, target] of now[kind].entries()) {
                    expect(target ?? 1).toBeGreaterThanOrEqual(before[kind][i] ?? 0);
                    expect(target ?? 1).toBeGreaterThan(0);
                }

                expect(hard ?? most[kind]).toBeGreaterThanOrEqual(medium ?? 0);
                expect(medium ?? most[kind]).toBeGreaterThanOrEqual(easy ?? 0);
                expect(hard ?? 0).toBeLessThanOrEqual(most[kind] ?? 0);
            }

            before = now;
        }
    });

    test("only ask for what the player has", () => {
        const poor = questTargets({ ...FORM, fresh: 60, quick: null, due: 2 });

        expect(poor.learn).toEqual([25, 50, null]);
        expect(poor.speed).toEqual([null, null, null]);
        expect(poor.review).toEqual([1, 2, null]);
        expect([poor.run, poor.mercy, poor.sequence, poor.chunks].flat().every((n) => n === null)).toBe(true);
    });

    test("speed gets harder with the level and has a floor", () => {
        expect(questTargets({ ...FORM, quick: 41_000 }).speed).toEqual([65, 55, 50]);
        expect(questTargets({ ...FORM, quick: 9000 }).speed).toEqual([20, 20, 20]);
    });
});

describe("the three of a day", () => {
    const kinds = (quests: readonly Quest[]) => quests.map(({ kind }) => kind);

    test("the first day has its own, also for who shows what they know", () => {
        const first = [
            { level: "easy", kind: "learn", target: 25 },
            { level: "medium", kind: "digits", target: 200 },
            { level: "hard", kind: "run", target: 50 },
        ];

        expect(today([])).toMatchObject(first);
        expect(today([knows(12, { day: TODAY })])).toMatchObject(first);
    });

    test("are of three kinds, not all daring, and new ones for each level when there are others", () => {
        const runs = [knows(17), run(1842, { day: "2026-12-20", splits: [40_000] })];
        const entries: Entry[] = [];
        let before: readonly Quest[] = [];

        for (let i = 0; i < 200; i++) {
            const day = new Date(Date.UTC(2026, 11, 21 + i)).toISOString().slice(0, 10);
            const { today: quests } = questsOf(runs, ledgerOf(entries), day);
            const entry = drawOf(runs, ledgerOf(entries), day);

            expect(new Set(kinds(quests)).size).toBe(3);
            expect(
                quests.filter(({ kind }) => ["run", "mercy", "row", "speed"].includes(kind)).length,
            ).toBeLessThan(3);
            expect(quests.some(({ kind }, level) => kind === before[level]?.kind)).toBe(false);

            before = quests;
            entries.push(entry as Entry);
        }

        expect(new Set(entries.flatMap(({ items }) => items.map((item) => item.split(":")[0]))).size).toBe(9);
    });

    test("stay as they were written down, whatever arrives from the days before", () => {
        const runs = [knows(3)];
        const entry = drawOf(runs, ledgerOf([]), TODAY) as Entry;
        const more = [...runs, run(2400, { day: YESTERDAY })];

        expect(today(more, entry).map(({ kind, target }) => [kind, target])).toEqual(
            today(runs).map(({ kind, target }) => [kind, target]),
        );
        expect(drawOf(more, ledgerOf([entry]), TODAY)).toBeNull();
    });
});

describe("what counts for a quest", () => {
    test("new digits, once ever, however they were learned", () => {
        const old = run(50, { mode: "learn", day: YESTERDAY, bonus: [[1, 25]] });
        const lesson = run(50, { mode: "learn", bonus: [[26, 50]] });
        const again = run(50, { mode: "learn", bonus: [] });
        const pass = run(100, { mode: "pass", learned: [1] });

        expect(nowAt("learn:100", [old, lesson, again])).toBe(25);
        expect(nowAt("learn:100", [old, lesson, again, pass])).toBe(75);
        expect(nowAt("learn:100", [knows(3, { day: TODAY })])).toBe(0);
    });

    test("digits from memory, and the furthest run of the day", () => {
        const runs = [run(80), run(40), run(30, { mode: "mercy" }), run(500, { day: YESTERDAY })];

        expect(nowAt("digits:900", runs)).toBe(150);
        expect(nowAt("run:200", runs)).toBe(80);
        expect(nowAt("mercy:200", runs)).toBe(30);
    });

    test("in a row: only digits that follow each other, up to a slip", () => {
        const slipped = run(90, {
            slips: [31],
            clean: [
                [1, 30],
                [32, 90],
            ],
        });
        const group: Span[] = Array.from({ length: 40 }, () => [1, 5]);

        expect(nowAt("row:200", [slipped])).toBe(59);
        expect(nowAt("row:200", [run(5, { mode: "learn", earned: group, clean: group })])).toBe(5);
    });

    test("a fast hundred, not one with a Peek", () => {
        const quick = run(250, { splits: [58_200, 41_000] });
        const peeked = { ...quick, aided: [[101, 105]] as Span[] };
        const speed = (runs: Run[]) => today(runs, drawn("digits:1", "speed:45", "run:9999"))[1];

        expect(quickestIn([quick])).toBe(41_000);
        expect(quickestIn([peeked])).toBe(58_200);
        expect(speed([quick])).toMatchObject({ now: 41, share: 1, done: true });
        expect(speed([peeked])).toMatchObject({ now: 59, done: false });
        expect(speed([])).toMatchObject({ now: 0, share: 0, done: false });
    });

    test("only reviews that were due, each chunk once", () => {
        const review = (chunk: number) =>
            run(chunk * 100, {
                mode: "review",
                from: chunk * 100 - 99,
                earned: [[chunk * 100 - 99, chunk * 100]],
            });

        expect(nowAt("review:3:4,7,9", [review(4), review(4), review(5), review(9)])).toBe(2);
        expect(nowAt("review:3:4,7,9", [run(360, { mode: "review", from: 301 })])).toBe(0);
    });

    test("different places right first time, and different chunks with few slips", () => {
        const places = run(90, {
            mode: "sequence",
            clean: [
                [21, 30],
                [21, 30],
                [51, 60],
                [81, 84],
            ],
        });
        const chunks = run(420, { from: 50, slips: [130, 140, 150, 210, 220] });

        expect(nowAt("sequence:9", [places])).toBe(2);
        expect(nowAt("chunks:9", [chunks, chunks])).toBe(2);
    });
});

describe("claiming", () => {
    const quests = drawn("digits:50", "run:60", "row:900");

    test("pays once, and what is finished can wait for another day", () => {
        const runs = [run(80)];
        const [easy, medium, hard] = today(runs, quests);

        expect([easy?.done, medium?.done, hard?.done]).toEqual([true, true, false]);

        const claims = [easy, medium].flatMap((quest) => (quest ? claimOf(quest) : []));
        const later = questsOf(runs, ledgerOf([quests, ...claims.slice(0, 1)]), "2026-12-24");

        expect(later.earlier.map(({ id }) => id)).toEqual([medium?.id]);
        expect(overview(runs, TODAY, [quests, ...claims])).toMatchObject({
            coins: 25,
            chests: [{ id: medium?.id, tier: "plain" }],
            quests: { earlier: [], today: [{ claimed: true }, { claimed: true }, { claimed: false }] },
        });
    });
});

describe("a quest with double coins on", () => {
    const quests = drawn("digits:50", "run:60", "row:900");
    const chest: Entry = { id: "a", kind: "claim", coins: 0, items: ["coin30"] };
    const started: Entry = { id: "use:a", kind: "claim", coins: 0, items: ["use:coin30"] };
    const doubled = (to: number): Run => run(to, { boosted: { coin: 60_000 } });
    const coins = (runs: readonly Run[], ...entries: Entry[]) =>
        today(runs, quests, ...entries).map((quest) => quest.coins);

    test("says what it would pay while the booster is on", () => {
        expect(coins([])).toEqual([25, 0, 0]);
        expect(coins([], chest, started)).toEqual([50, 0, 0]);
    });

    test("pays twice when the run that finished it had it on", () => {
        const [easy] = today([doubled(60)], quests);

        expect(easy && claimOf(easy)).toMatchObject({ coins: 50, items: [] });
        expect(coins([doubled(30), run(30)])).toEqual([25, 0, 0]);
        expect(coins([run(30), doubled(30)])).toEqual([50, 0, 0]);
    });

    test("starting one later changes nothing for what is finished", () => {
        expect(coins([run(60)], chest, started)).toEqual([25, 0, 0]);
        expect(coins([run(60), doubled(60)], chest, started)).toEqual([25, 0, 0]);
    });

    test("chests stay the same", () => {
        const [, medium] = today([doubled(80)], quests);

        expect(medium && claimOf(medium)).toMatchObject({ coins: 0, items: ["chest:plain"] });
    });
});

describe("swapping", () => {
    const runs = [knows(17), run(900, { day: YESTERDAY, splits: [40_000] }), run(60)];
    const quests = drawn("digits:450", "sequence:20", "run:1300");
    const at = (...entries: Entry[]) => questsOf(runs, ledgerOf([quests, ...entries]), TODAY).today;
    const swap = (level: number, ...entries: Entry[]) =>
        swapFor(runs, ledgerOf([quests, ...entries]), at(...entries)[level] as Quest);

    test("the first is free, the next ones cost more each time, and looking twice changes nothing", () => {
        const first = swap(0);
        const entry = first?.entry(999_999) as Entry;
        const second = swap(2, entry);

        expect(swap(0)).toMatchObject({ kind: first?.kind, target: first?.target, cost: 0 });
        expect(entry).toMatchObject({ id: `reroll:${TODAY}:1`, kind: "buy", coins: 0 });
        expect(second?.cost).toBe(10);
        expect(swap(1, entry, second?.entry(1) as Entry)?.cost).toBe(20);
    });

    test("the new one keeps its place, starts from nothing and is a kind that wasn't there", () => {
        const seen = new Set(["digits", "sequence", "run"]);
        const entries: Entry[] = [];

        for (let next = swap(0); next; next = swap(0, ...entries)) {
            expect(seen.has(next.kind)).toBe(false);
            seen.add(next.kind);
            entries.push(next.entry(Number.MAX_SAFE_INTEGER));

            expect(at(...entries)[0]).toMatchObject({
                level: "easy",
                kind: next.kind,
                now: 0,
                claimed: false,
            });
        }

        expect(entries.length).toBeGreaterThan(2);
    });

    test("not for one that is finished", () => {
        const done = questsOf(runs, ledgerOf([drawn("digits:50", "sequence:20", "run:1300")]), TODAY).today;

        expect(swapFor(runs, ledgerOf([]), done[0] as Quest)).toBeNull();
    });
});

describe("chests", () => {
    const having: Belongings = { freezes: 0, unowned: ["bow", "cap"] };
    /** Numbers in the order they are asked for, then the last one again and again. */
    const fixed = (...numbers: number[]) => {
        let i = 0;

        return () => numbers[Math.min(i++, numbers.length - 1)] ?? 0;
    };

    test("each tap can make one better, but never better than Prism, and a Crown stays one", () => {
        const always = rollChest("silver", having, fixed(0, 0, 0, 0.9));

        expect(always.ups).toEqual([true, true, false]);
        expect(tierAfter("silver", always, 1)).toBe("gold");
        expect(tierAfter("silver", always)).toBe("prism");
        expect(always).toMatchObject({ coins: 180, extras: [] });
        expect(rollChest("crown", having, fixed(0)).ups).toEqual([false, false, false]);
    });

    test("a Crown has two more things in it, never the same one to wear twice", () => {
        for (let i = 0; i < 300; i++) {
            const { coins, extras } = rollChest("crown", having, Math.random);
            const worn = extras.flatMap((extra) => (extra.kind === "wear" ? extra.item : []));

            expect(coins).toBe(500);
            expect(extras).toHaveLength(2);
            expect(new Set(worn).size).toBe(worn.length);
        }
    });

    test("a plain one never holds what someone saves up for", () => {
        const all = { freezes: 0, unowned: unownedOf(ledgerOf([])) };
        const dearest = (tier: Tier): number => {
            const items = Array.from({ length: 4000 }, () => rollChest(tier, all, Math.random)).flatMap(
                (roll) => (tierAfter(tier, roll) === tier ? roll.extras : []),
            );

            return Math.max(
                0,
                ...items.map((extra) => (extra.kind === "wear" ? (itemOf(extra.item).price ?? 0) : 0)),
            );
        };

        expect(dearest("plain")).toBeLessThanOrEqual(300);
        expect(dearest("silver")).toBeLessThanOrEqual(600);
        expect(dearest("gold")).toBeLessThanOrEqual(1500);
        expect(dearest("crown")).toBeGreaterThan(1500);
    });

    test("nothing to wear is left when everything is owned", () => {
        const extras = Array.from(
            { length: 500 },
            () => rollChest("crown", { freezes: 0, unowned: [] }, Math.random).extras,
        ).flat();

        expect(extras.some(({ kind }) => kind === "wear")).toBe(false);
        expect(extras.every((extra) => extra.kind !== "boost" || extra.boost.endsWith("30"))).toBe(true);
    });

    test("what it held can be read back from its entry", () => {
        const chest: Chest = { id: "level:10", tier: "silver" };

        for (let i = 0; i < 100; i++) {
            const roll = rollChest(chest.tier, having, Math.random);
            const entry = openingOf(chest, roll, TODAY);

            expect(rollOf(entry)).toEqual(roll);
            expect(readEntry(entry.id, { ...entry })).toEqual(entry);
        }

        expect(BOOSTS).toHaveLength(4);
        expect(TIERS).toHaveLength(5);
    });
});

describe("what levels pay", () => {
    test("a few coins each time, and a chest on every tenth", () => {
        expect(levelPay(1)).toEqual({ coins: 0, chests: [] });
        expect(levelPay(7)).toEqual({ coins: 20, chests: [] });
        expect(levelPay(90)).toEqual({ coins: 20, chests: ["silver"] });
        expect(levelPay(210)).toEqual({ coins: 20, chests: ["silver"] });
        expect(levelPay(200)).toEqual({ coins: 20, chests: ["prism"] });
    });

    test("the coins add up", () => {
        let sum = 0;

        for (let level = 1; level <= 450; level++) {
            sum += levelPay(level).coins;
            expect(levelCoins(level)).toBe(sum);
        }
    });

    test("chests wait until they are opened, without being claimed", () => {
        const rich = [run(100, { xp: 100 * 6000 })];
        const before = overview(rich, TODAY);
        const [chest] = before.chests;

        expect(before.level.level).toBe(10);
        expect(before.chests).toEqual([{ id: "level:10", tier: "silver" }]);

        const opening = openingOf(
            chest as Chest,
            { ups: [], coins: 40, extras: [{ kind: "freeze" }] },
            TODAY,
        );
        const after = overview(rich, TODAY, [opening]);

        expect(after).toMatchObject({ chests: [], coins: before.coins + 40, freezes: 1 });
    });
});

describe("buying a booster", () => {
    const again = (...bought: number[]) =>
        boosterBuy(
            ledgerOf(bought.map((n) => ({ id: `buy:xp:${TODAY}:${n}`, kind: "buy", coins: 0, items: [] }))),
            TODAY,
        );

    test("costs twice as much each time on one day, three times at most", () => {
        expect(again()).toEqual({ id: `buy:xp:${TODAY}:1`, kind: "buy", coins: -150, items: ["xp15"] });
        expect(again(1)?.coins).toBe(-300);
        expect(again(1, 2)?.coins).toBe(-600);
        expect(again(1, 2, 3)).toBeNull();
    });

    test("says what the next one costs and how many are left", () => {
        expect(boosterOffer(ledgerOf([]), TODAY)).toEqual({ price: 150, left: 3 });
    });

    test("begins again the next day", () => {
        const first = again();

        expect(first && boosterBuy(ledgerOf([first]), addDays(TODAY, 1))?.coins).toBe(-150);
    });

    test("is there to be started", () => {
        const first = again();

        expect(first && boostersOf([], ledgerOf([first])).held).toEqual([
            { id: `buy:xp:${TODAY}:1`, boost: "xp15" },
        ]);
    });
});

test("an entry that isn't one is left out", () => {
    expect(readEntry("a", { kind: "gift", coins: 1, items: [] })).toBeNull();
    expect(readEntry("a", { kind: "claim", coins: 1.5, items: [] })).toBeNull();
    expect(readEntry("a", { kind: "claim", coins: 1, items: [5] })).toBeNull();
    expect(QUEST_LEVELS).toHaveLength(3);
});
