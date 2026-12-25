import "fake-indexeddb/auto";
import { FIRST_WORN, NO_PLANS, NO_PREFS, packPlans, packPrefs, type Run } from "@spidrun/core";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { openStore } from "../src/account/store";
import { type Shared, sharedCloud } from "../src/dev/pretendCloud";
import { type PretendIdentity, pretendIdentity } from "../src/dev/pretendIdentity";
import { type Membership, type Names, openMembership } from "../src/sync/membership";
import type { Sync } from "../src/sync/sync";

const run = (id: string): Run => ({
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
});

let count = 0;
let names: Names;
let people: Map<string, Shared>;
let identity: PretendIdentity;
let restart: ReturnType<typeof vi.fn<() => void>>;
const syncs: Sync[] = [];

const open = (): Membership => openMembership({ identity, names, restart });
const runsIn = async (name: string) => (await openStore(name).load()).runs.map(({ id }) => id);

/** What the app does each time it starts: open the record and bring it up to date. */
async function start(): Promise<{ member: Membership; record: string; sync: Sync | null }> {
    const member = open();
    const record = await member.record();
    const sync = member.keep(openStore(record), () => {});
    await sync?.refresh();

    if (sync) {
        syncs.push(sync);
    }

    return { member, record, sync };
}

beforeEach(() => {
    count++;
    names = { person: `person-${count}`, guest: `guest-${count}`, account: `account-${count}/` };
    people = new Map([["ada", sharedCloud()]]);
    identity = pretendIdentity(people, "ada");
    restart = vi.fn();
});

afterEach(() => {
    for (const sync of syncs.splice(0)) {
        sync.stop();
    }
});

describe("signing in", () => {
    test("what a guest played goes to the account, and the guest is gone", async () => {
        await openStore(names.guest).saveRun(run("a"));
        await openStore(names.guest).changePlans((all) => ({ ...all, plans: { 1: [[50, 50]] } }));
        await openStore(names.guest).changePrefs((all) => ({ ...all, prefs: { ...all.prefs, goal: 400 } }));
        const guest = await start();
        expect([guest.record, guest.sync, guest.member.person]).toEqual([names.guest, null, null]);

        await guest.member.signIn("google");
        expect(restart).toHaveBeenCalledOnce();

        const { member, record, sync } = await start();
        expect(member.person).toMatchObject({ uid: "ada", name: "Player", provider: "google" });
        expect(await runsIn(record)).toEqual(["a"]);
        expect([...(people.get("ada")?.runs.keys() ?? [])]).toEqual(["a"]);
        expect(people.get("ada")?.settings).toMatchObject({
            plans: { value: packPlans({ 1: [[50, 50]] }) },
            prefs: { value: packPrefs({ goal: 400, color: "lime", worn: FIRST_WORN, wish: null }) },
        });
        expect(sync?.state()).toBe("saved");
        expect(await openStore(names.guest).load()).toEqual({
            runs: [],
            drafts: [],
            entries: [],
            openings: [],
            plans: NO_PLANS,
            prefs: NO_PREFS,
        });
    });

    test("an account with progress keeps it and gains the guest's", async () => {
        const phone = names;
        await (await start()).member.signIn("google");
        const first = await start();
        await openStore(first.record).saveRun(run("phone"));
        await first.sync?.send();

        names = { person: "laptop", guest: "laptop-guest", account: "laptop/" };
        await openStore(names.guest).saveRun(run("laptop"));
        await (await start()).member.signIn("google");
        expect(await runsIn((await start()).record)).toEqual(["laptop", "phone"]);

        names = phone;
        expect(await runsIn((await start()).record)).toEqual(["laptop", "phone"]);
    });

    test("a run another tab saves meanwhile isn't lost", async () => {
        const tab = openStore(names.guest);
        await tab.saveRun(run("0"));
        await (await start()).member.signIn("google");

        const signedIn = open().record();

        for (let i = 1; i < 30; i++) {
            await tab.saveRun(run(`${i}`));
        }

        await signedIn;
        expect(await runsIn((await start()).record)).toHaveLength(30);
    });

    test("closing the window changes nothing", async () => {
        identity.problem = "closed";
        const { member } = await start();

        await expect(member.signIn("github")).rejects.toMatchObject({ problem: "closed" });
        expect(restart).not.toHaveBeenCalled();
        expect(open().person).toBeNull();
    });

    test("again as somebody else is refused, and nothing is mixed", async () => {
        await (await start()).member.signIn("google");
        const { member, record } = await start();
        await openStore(record).saveRun(run("mine"));
        identity = pretendIdentity(people, "bob");
        const again = open();

        await expect(again.signIn("google")).rejects.toMatchObject({ problem: "person" });
        expect(open().person?.uid).toBe(member.person?.uid);
        expect(await runsIn(record)).toEqual(["mine"]);
    });
});

test("signing in again after the account was deleted elsewhere starts a new one, empty", async () => {
    await (await start()).member.signIn("google");
    const { record } = await start();
    await openStore(record).saveRun(run("old"));
    people.set("ada again", sharedCloud());
    identity = pretendIdentity(people, "ada again", 0, "ada");
    await open().signIn("google");

    expect(restart).toHaveBeenLastCalledWith("deleted");
    const again = await start();
    expect(again.member.person?.uid).toBe("ada again");
    expect(await runsIn(again.record)).toEqual([]);
    expect(await runsIn(record)).toEqual([]);
});

describe("leaving", () => {
    test("an answer that comes after signing out writes nothing", async () => {
        await (await start()).member.signIn("google");
        const { member, record, sync } = await start();
        await openStore(record).saveRun(run("a"));
        const late = sync?.refresh();
        await member.signOut();
        await late;

        expect(await runsIn(record)).toEqual([]);
        expect(await openStore(record).mark()).toBeNull();
    });

    test("an account deleted on another device goes from this one, which says so", async () => {
        await (await start()).member.signIn("google");
        const { record, sync } = await start();
        const shared = people.get("ada");

        if (shared) {
            shared.account = "deleted";
        }

        await openStore(record).saveRun(run("late"));
        await sync?.send();
        await vi.waitFor(() => expect(restart).toHaveBeenLastCalledWith("deleted"));

        expect(open().person).toBeNull();
        expect(await runsIn(record)).toEqual([]);
    });

    test("signing out leaves nothing on the device and everything in the account", async () => {
        await (await start()).member.signIn("google");
        const { member, record, sync } = await start();
        await openStore(record).saveRun(run("a"));
        await sync?.send();
        await member.signOut();

        expect(open().person).toBeNull();
        expect(await runsIn(record)).toEqual([]);
        expect(people.get("ada")?.runs.size).toBe(1);
        expect(identity.asked.at(-1)).toBe("sign out");
    });

    test("deleting asks who it is, then empties the cloud before the sign-in goes", async () => {
        await (await start()).member.signIn("google");
        const { member, record, sync } = await start();
        await openStore(record).saveRun(run("a"));
        await sync?.send();
        await member.erase();

        expect(identity.asked).toEqual(["sign in", "confirm", "remove", "sign out"]);
        expect(people.get("ada")).toMatchObject({ account: "deleted", runs: new Map() });
        expect(await runsIn(record)).toEqual([]);
        expect(open().person).toBeNull();
    });

    test("deleting stops there when the player closes the window", async () => {
        await (await start()).member.signIn("google");
        const { member } = await start();
        identity.problem = "closed";

        await expect(member.erase()).rejects.toMatchObject({ problem: "closed" });
        expect(people.get("ada")?.account).toBe("there");
        expect(open().person).not.toBeNull();
    });
});
