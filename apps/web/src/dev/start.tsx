import { dayKeyFor, type PiDigits } from "@spidrun/core";
import { render } from "solid-js/web";

import type { Account } from "../account/account";
import { openStore } from "../account/store";
import type { Place, Tab } from "../screens/home/Home";
import { typeAlong } from "./autopilot";
import { DevTools } from "./DevTools";
import { applyLook } from "./look";
import { PageScene } from "./PageScene";
import { PLAYERS, type PlayerId } from "./players";
import { SCENES, type Scene } from "./scenes";

/** Made-up players have a record of their own, so the real progress on this device is never touched. */
const RECORD = "spidrun/dev";
const PLAYING = "spidrun:dev:player";
const NEXT = "spidrun:dev:next";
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

function forget(name: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

export interface Dev {
    /** The record to open, when it isn't the device's own. */
    record: string | null;
    tab: Tab | undefined;
    place: Place | undefined;
    /** Call once the app is on the screen. */
    show: (account: Account, pi: PiDigits) => void;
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

    if (scene?.mercy !== undefined) {
        localStorage.setItem("spidrun:no-mercy", scene.mercy ? "1" : "0");
    }

    if (player !== null && asked !== null) {
        await forget(RECORD);
        const store = openStore(RECORD);

        for (const run of PLAYERS[player].runs(dayKeyFor(new Date(now), 0), now)) {
            await store.saveRun(run);
        }
    }

    return {
        record: player && RECORD,
        tab: scene?.tab,
        place: scene?.place,
        show(account, pi) {
            const root = document.createElement("div");
            document.body.append(root);
            render(() => <DevTools account={account} pi={pi} player={player} />, root);

            const page = scene?.page;

            if (page) {
                const over = document.createElement("div");
                document.body.append(over);
                render(() => <PageScene page={page} account={account} pi={pi} />, over);
            }

            if (scene?.activity) {
                account.begin(scene.activity);

                if (scene.typing) {
                    const { typing } = scene;
                    setTimeout(() => void typeAlong(account, pi, typing), SETTLE);
                }
            }
        },
    };
}
