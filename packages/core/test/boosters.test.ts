import { describe, expect, test } from "vitest";

import {
    boostersOf,
    boostsOn,
    createPiDigits,
    type Doubles,
    type Entry,
    endSession,
    finishSession,
    ledgerOf,
    openingOf,
    overview,
    paid,
    press,
    type Run,
    rankedSetup,
    startOf,
    startSession,
} from "../src";

const pi = createPiDigits("1415926535".repeat(20));
const DAY = "2026-12-22";
const MINUTE = 60_000;

const chest = (id: string, ...boosts: ("xp15" | "xp30" | "coin15" | "coin30")[]): Entry =>
    openingOf(
        { id, tier: "gold" },
        {
            ups: [false, false, false],
            coins: 100,
            extras: boosts.map((boost) => ({ kind: "boost", boost }) as const),
        },
        DAY,
    );

const boosters = (entries: readonly Entry[], runs: readonly Run[] = []) =>
    boostersOf(runs, ledgerOf(entries));

/** Every booster that `entries` gave, started. */
const started = (...entries: Entry[]): Entry[] => [...entries, ...boosters(entries).held.map(startOf)];

/** A ranked run of 100 digits that takes `ms` from its first key to its end. */
function play(entries: readonly Entry[], ms: number, runs: readonly Run[] = [], boosts?: readonly Doubles[]) {
    let session = startSession({
        id: `run${runs.length}`,
        ...rankedSetup(),
        boosts: boosts ?? boostsOn(boosters(entries, runs)),
    });

    for (let pos = 1; pos <= 100; pos++) {
        session = press(session, pi, pi.at(pos), 1000 + pos).session;
    }

    const finish = finishSession({ runs, plans: {}, entries }, endSession(session, 1001 + ms), {
        day: DAY,
        at: 1001 + ms,
    });

    if (!finish) {
        throw new Error("nothing was saved");
    }

    return finish;
}

describe("boosters", () => {
    test("a chest gives them, the shorter ones first, and each can be started once", () => {
        const given = [chest("a", "coin15", "xp30"), chest("b", "xp15")];
        const { held, left } = boosters(given);

        expect(held.map(({ boost }) => boost)).toEqual(["xp15", "xp30", "coin15"]);
        expect(new Set(held.map(({ id }) => id)).size).toBe(3);
        expect(left).toEqual({ xp: 0, coin: 0 });

        const [first] = held;
        const after = boosters([...given, ...(first ? [startOf(first), startOf(first)] : [])]);

        expect(after.held.map(({ boost }) => boost)).toEqual(["xp30", "coin15"]);
        expect(after.left).toEqual({ xp: 15 * MINUTE, coin: 0 });
    });

    test("a second of the same kind adds its time, and the other kind has its own", () => {
        expect(boosters(started(chest("a", "xp15", "xp30"), chest("b", "coin30"))).left).toEqual({
            xp: 45 * MINUTE,
            coin: 30 * MINUTE,
        });
    });

    test("each doubles its own pay, the extra of a section too", () => {
        expect(paid("mercy", 10, { boosts: ["xp"] })).toEqual({ xp: 3000, coins: 10 });
        expect(paid("mercy", 10, { boosts: ["coin"] })).toEqual({ xp: 1500, coins: 20 });
        expect(paid("learn", 10, { bonus: 10, boosts: ["xp", "coin"] })).toEqual({ xp: 4000, coins: 20 });
    });

    test("only a session's own time is used up", () => {
        const entries = started(chest("a", "xp15"));
        const { run, after } = play(entries, 4 * MINUTE);

        expect(run).toMatchObject({ xp: 25_000, coins: 100, boosted: { xp: 4 * MINUTE } });
        expect(after.boosters.left).toEqual({ xp: 11 * MINUTE, coin: 0 });
        expect(overview([run], "2027-02-01", entries).boosters.left.xp).toBe(11 * MINUTE);
    });

    test("one that runs out lasts until the session ends, and takes nothing from the next one", () => {
        const entries = started(chest("a", "xp15"));
        const long = play(entries, 40 * MINUTE).run;
        expect(long).toMatchObject({ xp: 25_000, boosted: { xp: 15 * MINUTE } });

        const plain = play(entries, MINUTE, [long]).run;
        expect(plain.xp).toBe(12_500);
        expect(plain.boosted).toBeUndefined();

        const more = [...entries, ...started(chest("b", "xp15"))];
        expect(boosters(more, [long]).left.xp).toBe(15 * MINUTE);
    });

    test("what was on at the start counts, also when another device used the time meanwhile", () => {
        const entries = started(chest("a", "xp15"));
        const elsewhere = play(entries, 20 * MINUTE).run;

        expect(play(entries, MINUTE, [elsewhere], ["xp"]).run).toMatchObject({
            xp: 25_000,
            boosted: { xp: 0 },
        });
    });

    test("chests and levels pay the same with one on", () => {
        const entries = started(chest("a", "coin30"));
        const { before, after } = play(entries, MINUTE);

        // One hundred from the chest, and two for a hundred digits.
        expect([before.coins, after.coins]).toEqual([100, 102]);
    });
});
