import "fake-indexeddb/auto";
import {
    type Entry,
    FIRST_WORN,
    NO_PLANS,
    NO_PREFS,
    type Plan,
    packPlans,
    type Run,
    settlePlans,
} from "@spidrun/core";
import { afterEach, describe, expect, test, vi } from "vitest";

import type { News } from "../src/account/live";
import { openStore, type Store } from "../src/account/store";
import { type PretendCloud, pretendCloud, type Shared, sharedCloud } from "../src/dev/pretendCloud";
import { partsFor, sizeOfRun } from "../src/sync/parts";
import { openSync, type Sync } from "../src/sync/sync";

const HALVES: Plan = [[50, 50]];
const FIFTHS: Plan = [[20, 20, 20, 20, 20]];

const run = (id: string, over: Partial<Run> = {}): Run => ({
    id,
    mode: "ranked",
    day: "2026-12-23",
    at: 1,
    from: 1,
    to: 12,
    ms: 4000,
    slips: [],
    splits: [],
    goal: 10,
    xp: 1200,
    coins: 12,
    earned: [[1, 12]],
    clean: [[1, 12]],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [],
    ...over,
});

interface Device {
    store: Store;
    cloud: PretendCloud;
    sync: Sync;
    heard: News[];
    ids: () => Promise<string[]>;
    regroup: (chunk: number, plan: Plan) => Promise<unknown>;
}

const devices: Device[] = [];
let named = 0;

function device(shared: Shared, store = openStore(`sync-${named++}`)): Device {
    const cloud = pretendCloud(shared);
    const heard: News[] = [];
    const sync = openSync({ store, cloud, receive: (news) => heard.push(news) });
    const made: Device = {
        store,
        cloud,
        sync,
        heard,
        ids: async () => (await store.load()).runs.map((one) => one.id),
        regroup: (chunk, plan) =>
            store.changePlans((all) => settlePlans(all, chunk, { ...all.plans, [chunk]: plan })),
    };
    devices.push(made);

    return made;
}

afterEach(() => {
    for (const { sync } of devices.splice(0)) {
        sync.stop();
    }

    vi.useRealTimers();
});

describe("runs", () => {
    test("played on two devices, all are on both, once", async () => {
        const shared = sharedCloud();
        const [a, b] = [device(shared), device(shared)];
        await a.store.saveRun(run("a"));
        await b.store.saveRun(run("b"));
        await b.store.saveRun(run("old", { day: "2026-11-30" }));
        await a.sync.refresh();
        await b.sync.refresh();
        await a.sync.refresh();

        expect(await a.ids()).toEqual(["a", "b", "old"]);
        expect(await b.ids()).toEqual(["a", "b", "old"]);
        expect(a.sync.state()).toBe("saved");
        expect(shared.runs.get("old")?.part).toBe("2026-11");
        expect(a.heard).toMatchObject([{ runs: [{ id: "a" }, { id: "b" }, { id: "old" }] }]);
    });

    test("without a connection they wait, and go once there is one", async () => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        const a = device(sharedCloud());
        a.cloud.mood = "away";
        await a.store.saveRun(run("a"));
        await a.sync.send();
        expect([a.sync.state(), a.sync.unsent()]).toEqual(["waiting", 1]);

        a.cloud.mood = "fine";
        vi.advanceTimersByTime(5000);
        vi.useRealTimers();
        await vi.waitFor(() => expect([a.sync.state(), a.sync.unsent()]).toEqual(["saved", 0]));
    });

    test("one that got through just before the app died isn't sent or counted again", async () => {
        const shared = sharedCloud();
        const a = device(shared);
        await a.store.saveRun(run("a"));
        await a.cloud.open();
        await a.cloud.addRuns("2026-12", [run("a")]);
        await a.sync.refresh();

        expect(await a.store.unsent()).toEqual([]);
        expect(shared.runs.size).toBe(1);
    });

    test("one finished while others are being sent goes too", async () => {
        const shared = sharedCloud();
        const a = device(shared);
        await a.store.saveRun(run("a"));
        const sending = a.sync.send();
        await a.store.saveRun(run("b"));
        await Promise.all([sending, a.sync.send()]);

        expect([...shared.runs.keys()]).toEqual(["a", "b"]);
        expect(a.sync.unsent()).toBe(0);
    });

    test("after the first look, a finished run costs one call", async () => {
        const shared = sharedCloud();
        const a = device(shared);
        await a.sync.refresh();
        const before = shared.calls;
        await a.store.saveRun(run("a"));
        await a.sync.send();

        expect(shared.calls - before).toBe(1);
    });

    test("refused ones stay on the device and say so", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const shared = sharedCloud();
        const a = device(shared);
        await a.sync.refresh();
        await a.store.saveRun(run("a"));
        a.cloud.mood = "refused";
        await a.sync.send();

        expect([a.sync.state(), a.sync.unsent()]).toEqual(["refused", 1]);
        expect(await a.ids()).toEqual(["a"]);
    });
});

describe("a deleted account", () => {
    test("is noticed by another device, which can't bring it back", async () => {
        const shared = sharedCloud();
        const [a, b] = [device(shared), device(shared)];
        await a.store.saveRun(run("a"));
        await a.sync.refresh();
        await b.sync.refresh();
        await a.cloud.erase();
        await b.store.saveRun(run("late"));
        await b.sync.send();

        expect(b.sync.state()).toBe("gone");
        expect(shared.runs.size).toBe(0);
        await b.sync.refresh();
        expect(shared.account).toBe("deleted");
    });

    test("is noticed when the app starts again", async () => {
        const shared = sharedCloud();
        const a = device(shared);
        await a.sync.refresh();
        await a.cloud.erase();
        const again = device(shared, a.store);
        await again.sync.refresh();

        expect(again.sync.state()).toBe("gone");
    });
});

describe("groups", () => {
    test("changed on two devices in different chunks, both have both", async () => {
        const shared = sharedCloud();
        const [a, b] = [device(shared), device(shared)];
        await a.sync.refresh();
        await b.sync.refresh();
        await a.regroup(1, HALVES);
        await b.regroup(2, FIFTHS);
        await a.sync.send();
        await b.sync.send();
        await a.sync.refresh();

        const both = { 1: HALVES, 2: FIFTHS };
        expect((await a.store.load()).plans).toEqual({ plans: both, known: both, clashes: {} });
        expect((await b.store.load()).plans).toEqual({ plans: both, known: both, clashes: {} });
        expect(b.heard).toEqual([{ plans: { plans: both, known: { 1: HALVES }, clashes: {} } }]);
    });

    test("changed on both in the same chunk, each keeps its own until the player picks", async () => {
        const shared = sharedCloud();
        const [a, b] = [device(shared), device(shared)];
        await a.regroup(1, HALVES);
        await b.regroup(1, FIFTHS);
        await a.sync.refresh();
        await b.sync.refresh();
        await b.sync.refresh();

        expect((await b.store.load()).plans).toMatchObject({ plans: { 1: FIFTHS }, clashes: { 1: HALVES } });
        expect(shared.settings.plans?.value).toBe(packPlans({ 1: HALVES }));

        await b.regroup(1, FIFTHS);
        await b.sync.send();
        await a.sync.refresh();
        expect((await a.store.load()).plans).toEqual({
            plans: { 1: FIFTHS },
            known: { 1: FIFTHS },
            clashes: {},
        });
    });

    test("a device with none sends nothing", async () => {
        const shared = sharedCloud();
        const a = device(shared);
        await a.sync.refresh();

        expect(shared.settings).toEqual({});
        expect((await a.store.load()).plans).toEqual(NO_PLANS);
    });
});

describe("choices", () => {
    const prefer = (one: Device, prefs: object): Promise<unknown> =>
        one.store.changePrefs((all) => ({ ...all, prefs: { ...all.prefs, ...prefs } }));

    test("a goal from one device and a color from the other are on both", async () => {
        const shared = sharedCloud();
        const [a, b] = [device(shared), device(shared)];
        await a.sync.refresh();
        await b.sync.refresh();
        await prefer(a, { goal: 700 });
        await prefer(b, { color: "rose" });
        await a.sync.send();
        await b.sync.send();
        await a.sync.refresh();

        const both = { goal: 700, color: "rose", worn: FIRST_WORN, wish: null };
        expect((await a.store.load()).prefs).toEqual({ prefs: both, known: both });
        expect((await b.store.load()).prefs).toEqual({ prefs: both, known: both });
        expect(a.heard).toEqual([{ prefs: { prefs: both, known: both } }]);
    });

    test("the last change wins", async () => {
        const shared = sharedCloud();
        const [a, b] = [device(shared), device(shared)];
        await prefer(a, { goal: 700 });
        await a.sync.refresh();
        await prefer(b, { goal: 900 });
        await b.sync.refresh();
        await a.sync.refresh();

        expect((await a.store.load()).prefs.prefs.goal).toBe(900);
        expect((await device(sharedCloud()).store.load()).prefs).toEqual(NO_PREFS);
    });
});

describe("the ledger", () => {
    const entry = (id: string, coins = 5): Entry => ({ id, kind: "claim", coins, items: ["freeze"] });
    const entries = async ({ store }: Device) => (await store.load()).entries;

    test("claims from two devices are on both, and the same one counts once", async () => {
        const shared = sharedCloud();
        const [a, b] = [device(shared), device(shared)];
        await a.store.addEntries([entry("quest:1", 25), entry("a")]);
        await b.store.addEntries([entry("b"), entry("quest:1", 30), entry("c")]);
        await a.sync.refresh();
        await b.sync.refresh();
        await a.sync.refresh();

        const ids = ["a", "b", "c", "quest:1"];
        expect((await entries(a)).map(({ id }) => id)).toEqual(ids);
        expect(await entries(b)).toEqual(await entries(a));
        expect((await entries(b)).at(-1)).toEqual(entry("quest:1", 25));
        expect(shared.ledger.map(({ id }) => id).sort()).toEqual(ids);
        expect(await b.store.unsentEntries()).toEqual([]);
        expect(b.sync.state()).toBe("saved");
    });

    test("what needs the cloud's word is asked for again with everything it knows", async () => {
        const shared = sharedCloud();
        const [a, b] = [device(shared), device(shared)];
        await Promise.all([a.sync.refresh(), b.sync.refresh()]);

        expect(await a.sync.post(() => entry("open:x", 40))).toEqual(entry("open:x", 40));
        expect(a.heard).toContainEqual({ entries: [entry("open:x", 40)] });

        const isThere = () => b.heard.some((news) => "entries" in news);
        const answer = await b.sync.post(() => (isThere() ? null : entry("open:x", 100)));

        expect(answer).toBeNull();
        expect(await entries(b)).toEqual([entry("open:x", 40)]);
    });

    test("without a connection it says so at once, and never happens later", async () => {
        const shared = sharedCloud();
        const a = device(shared);
        await a.sync.refresh();
        a.cloud.mood = "away";

        await expect(a.sync.post(() => entry("open:x"))).rejects.toMatchObject({ kind: "away" });

        a.cloud.mood = "fine";
        await a.sync.refresh();

        expect(shared.ledger).toEqual([]);
        expect(await entries(a)).toEqual([]);
    });
});

describe("the documents of a month", () => {
    test("a full one is followed by the next", () => {
        const parts = partsFor([run("a"), run("b")], { "2026-12": 800 * 1024, "2026-12-2": 10 });

        expect(parts).toEqual([
            { name: "2026-12-2", runs: [run("a"), run("b")], size: 10 + sizeOfRun(run("a")) * 2 },
        ]);
    });

    test("a lot at once goes in several loads and never overfills one", () => {
        const many = Array.from({ length: 9000 }, (_, n) => run(`run-${n}`));
        const parts = partsFor(many, {});

        expect(parts.flatMap((part) => part.runs)).toEqual(many);
        expect(new Set(parts.map((part) => part.name))).toEqual(new Set(["2026-12", "2026-12-2"]));
        expect(Math.max(...parts.map((part) => part.size))).toBeLessThan(720 * 1024);
    });
});
