import { DEFAULT_PLAN, dayKeyFor, PACK_FORMAT, type PiDigits } from "@spidrun/core";
import { render } from "solid-js/web";

import type { Where } from "../App";
import type { Account } from "../account/account";
import { deleteStore, openStore } from "../account/store";
import { openLink } from "../lib/links";
import { pretend as piDay } from "../lib/piDay";
import { input } from "../lib/settings";
import type { Person } from "../sync/identity";
import type { Names } from "../sync/membership";
import { typeAlong } from "./autopilot";
import { DevTools } from "./DevTools";
import { Drawings } from "./Drawings";
import { applyLook } from "./look";
import { PageScene } from "./PageScene";
import { PLAYERS, type PlayerId } from "./players";
import { pretendCloud, sharedCloud } from "./pretendCloud";
import { type PretendIdentity, pretendIdentity } from "./pretendIdentity";
import { type PretendAccount, SCENES, type Scene } from "./scenes";
import { watchTaps } from "./watchTaps";

/** Made-up players have a record of their own, so the real progress on this device is never touched. */
const NAMES: Names = {
    person: "spidrun:dev:person",
    guest: "spidrun/dev",
    account: "spidrun/dev/account/",
};
const UID = "player";
const PLAYING = "spidrun:dev:player";
const NEXT = "spidrun:dev:next";
const INVITED = "spidrun:invited";
const DARE = "spidrun:dare";
const INTROS = "spidrun:intros";
const PLANTED = "spidrun:planted";
/** What was chosen for the last shared picture. */
const PICTURE = "spidrun:share";
const PIE = "spidrun:pie";
const UPDATE = "spidrun:update";
/** Until the first screen has come in. */
const SETTLE = 450;

function isPlayer(id: string | null): id is PlayerId {
    return id !== null && id in PLAYERS;
}

function currentPlayer(): PlayerId | null {
    const id = localStorage.getItem(PLAYING);

    return isPlayer(id) ? id : null;
}

/** Starts the app again as `player`, or as whoever really uses this device. */
export function playAs(player: PlayerId | null, scene?: Scene): void {
    if (player === null) {
        localStorage.removeItem(PLAYING);
    } else {
        localStorage.setItem(PLAYING, player);
        sessionStorage.setItem(NEXT, scene?.name ?? "");
    }

    location.reload();
}

export interface Dev {
    /** Where to begin, when a scene was asked for. */
    where: Where | undefined;
    /** Null when it's the device's own player. */
    identity: PretendIdentity | null;
    names: Names | undefined;
    /** Call once the app is on the screen. What it returns takes the tools away again. */
    show: (account: Account, pi: PiDigits) => () => void;
}

/** What the cloud and the sign-in are like. They last until the page is loaded again. */
let pretend: PretendIdentity | null = null;

watchTaps();

function pretendFor(account: PretendAccount): PretendIdentity {
    const shared = sharedCloud();
    shared.account = account.deleted ? "deleted" : "there";
    const made = pretendIdentity(new Map([[UID, shared]]), UID, 900);
    made.problem = account.problem ?? null;

    return {
        ...made,
        // Once signed in again everything works.
        async signIn(provider) {
            const person = await made.signIn(provider);
            account.mood = "fine";

            return person;
        },
        cloud: () => Object.assign(pretendCloud(shared), { mood: account.mood ?? "fine" }),
    };
}

/** Writes the player's record: a guest's, or an account's of which the cloud has all but the last few. */
async function writeRecord(
    player: PlayerId,
    {
        account = {},
        goal,
        flags,
        worn,
        ledger,
        tapped,
    }: Pick<Scene, "goal" | "flags" | "worn" | "ledger" | "tapped"> & { account?: PretendAccount },
    now: number,
): Promise<void> {
    await Promise.all([deleteStore(NAMES.guest), deleteStore(NAMES.account + UID)]);
    localStorage.removeItem(NAMES.person);
    localStorage.removeItem(INVITED);
    localStorage.removeItem(DARE);
    localStorage.removeItem(INTROS);
    localStorage.removeItem(PLANTED);
    localStorage.removeItem(UPDATE);

    const store = openStore(account.signedIn ? NAMES.account + UID : NAMES.guest);
    const runs = PLAYERS[player].runs(dayKeyFor(new Date(now), 0), now);

    for (const run of runs) {
        await store.saveRun(run);
    }

    const entries = ledger?.(dayKeyFor(new Date(now), 0)) ?? [];
    await store.addEntries(entries);

    if (tapped) {
        await store.keepOpenings([{ id: "dev", taps: tapped }]);
    }

    if (goal !== undefined || flags || worn) {
        await store.changePrefs(({ known, prefs }) => ({
            known,
            prefs: {
                ...prefs,
                goal: goal ?? prefs.goal,
                flags: flags ?? prefs.flags,
                worn: { ...prefs.worn, ...worn },
            },
        }));
    }

    if (!account.signedIn) {
        return;
    }

    const person: Person = { uid: UID, name: "Player", provider: "google", providerId: UID };
    localStorage.setItem(NAMES.person, JSON.stringify(person));
    await store.confirm(
        { runs: runs.slice(0, runs.length - (account.unsent ?? 0)), entries },
        {
            format: PACK_FORMAT,
            since: 1,
            sizes: {},
            revs: {},
            ledger: 0,
        },
    );

    if (account.clash) {
        const mine = { [account.clash]: DEFAULT_PLAN };
        const theirs = { [account.clash]: Array.from({ length: 5 }, () => [10, 10]) };
        await store.changePlans(() => ({ plans: mine, known: theirs, clashes: theirs }));
    }
}

/** Writes the record of the player that was asked for and says what to open. */
export async function startDev(now: number): Promise<Dev> {
    applyLook();

    const player = currentPlayer();
    const asked = sessionStorage.getItem(NEXT);
    const scene = Object.values(SCENES)
        .flat()
        .find(({ name, player: whose }) => name === asked && whose === player);
    sessionStorage.removeItem(NEXT);

    const account = { ...scene?.account };
    piDay.isOn = scene?.piDay ?? false;

    if (player !== null) {
        pretend ??= pretendFor(account);
    }

    if (player !== null && asked !== null) {
        await writeRecord(player, { ...scene, account }, now);
        localStorage.removeItem(PICTURE);
        localStorage.removeItem(PIE);

        if (scene?.picture) {
            localStorage.setItem(PICTURE, JSON.stringify({ look: scene.picture }));
        }
    }

    return {
        where: scene && {
            tab: scene.tab ?? "today",
            place: scene.place ?? null,
            chests: scene.chests,
            intro: scene.intro,
            lost: scene.lost,
            update: scene.update,
        },
        identity: pretend,
        names: player === null ? undefined : NAMES,
        show(account, pi) {
            const root = document.createElement("div");
            document.body.append(root);
            const clear = render(() => <DevTools account={account} pi={pi} player={player} />, root);

            const page = scene?.page;

            if (page || scene?.drawings) {
                const over = document.createElement("div");
                document.body.append(over);
                render(
                    () => (page ? <PageScene page={page} account={account} pi={pi} /> : <Drawings />),
                    over,
                );
            }

            if (scene?.link) {
                openLink(scene.link);
            }

            if (scene?.activity) {
                account.begin(scene.activity, scene.input ?? input());

                if (scene.typing) {
                    const { typing } = scene;
                    setTimeout(() => void typeAlong(account, pi, typing), SETTLE);
                }
            }

            return () => {
                clear();
                root.remove();
            };
        },
    };
}
