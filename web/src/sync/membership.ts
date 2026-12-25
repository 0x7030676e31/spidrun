import { prefsToSend } from "@spidrun/core";

import { browserTabs, type News } from "../account/live";
import { deleteStore, openStore, type Store } from "../account/store";
import { log } from "../lib/log";
import { type Identity, type Person, PROVIDERS, type Provider, SignInError } from "./identity";
import { openSync, type Sync } from "./sync";

/** Where this device keeps who is signed in, and what is recorded for them and for a guest. */
export interface Names {
    person: string;
    guest: string;
    /** Followed by the account's id. */
    account: string;
}

export const NAMES: Names = {
    person: "spidrun:person",
    guest: "spidrun/guest",
    account: "spidrun/account/",
};

/** Why the app starts again after an account left this device: signed out or deleted here, or deleted elsewhere. */
export type Leaving = "left" | "deleted";

/** Who plays on this device, and everything that changes that. Each change starts the app again with `restart`. */
export interface Membership {
    /** Null for a guest. */
    person: Person | null;
    /** False in a build that has nowhere to sign in to. */
    canSignIn: boolean;
    /** The name of the record to open. What a guest played is brought into it first. */
    record(): Promise<string>;
    /** Null for a guest, whose record stays on the device. */
    keep(store: Store, receive: (news: News) => void): Sync | null;
    prepare(): void;
    /** Signs in, or signs in again when the sync state is `locked`. */
    signIn(provider: Provider): Promise<void>;
    /** Forgets the account on this device, with whatever it hasn't sent. */
    signOut(): Promise<void>;
    /** Deletes the account everywhere, after asking who it is once more. */
    erase(): Promise<void>;
}

export interface MembershipSetup {
    identity: Identity | null;
    names?: Names;
    restart: (why?: Leaving) => void;
}

export function openMembership({ identity, names = NAMES, restart }: MembershipSetup): Membership {
    const person = identity && savedPerson(names.person);
    let sync: Sync | null = null;
    let isErasing = false;

    /** Moves over what was played before signing in. What another tab still types or saves comes the next time. */
    const bringGuest = async (record: string): Promise<void> => {
        const store = openStore(names.guest);
        const guest = await store.load();
        const held = await browserTabs(names.guest).held();

        if (guest.drafts.some(({ id }) => held.has(id))) {
            return;
        }

        const isUsed =
            guest.runs.length +
                guest.drafts.length +
                guest.entries.length +
                Object.keys(guest.plans.plans).length >
                0 || prefsToSend(guest.prefs) !== null;

        if (isUsed) {
            log("account", () => "what a guest played moves to the account");
            await openStore(record).join(guest);
            await store.forget(guest);
        }
    };

    /** The record goes first: stopped halfway, the player is still signed in and gets it back from the cloud. */
    const forget = async (why: Leaving): Promise<void> => {
        log("account", () => `the account goes from this device: ${why}`);
        sync?.stop();

        if (person) {
            await deleteStore(names.account + person.uid);
        }

        localStorage.removeItem(names.person);
        await identity?.signOut().catch((error: unknown) => console.warn("could not sign out", error));
        restart(why);
    };

    return {
        person,
        canSignIn: identity !== null,

        async record() {
            log("account", () =>
                person === null ? "plays as a guest" : `signed in with ${person.provider}`,
            );

            if (person === null) {
                return names.guest;
            }

            const record = names.account + person.uid;
            await bringGuest(record);

            return record;
        },

        keep(store, receive) {
            if (identity !== null && person !== null) {
                sync = openSync({
                    store,
                    cloud: identity.cloud(person.uid),
                    receive,
                    onGone: () => {
                        if (!isErasing) {
                            void forget("deleted");
                        }
                    },
                });
            }

            return sync;
        },

        prepare: () => identity?.prepare(),

        async signIn(provider) {
            const next = await identity?.signIn(provider);

            if (!next) {
                return;
            }

            const isOther = person !== null && person.uid !== next.uid;

            if (isOther && !isSamePlayer(person, next)) {
                await identity?.signOut();
                throw new SignInError("person");
            }

            // The same player with a new account: the old one was deleted on another device, which signs this one out.
            if (isOther) {
                sync?.stop();
                await deleteStore(names.account + person.uid);
            }

            localStorage.setItem(names.person, JSON.stringify(next));
            restart(isOther ? "deleted" : undefined);
        },

        signOut: () => forget("left"),

        async erase() {
            if (identity === null || person === null) {
                return;
            }

            await identity.confirm(person);
            isErasing = true;
            await identity.cloud(person.uid).erase();
            await identity.remove();
            await forget("left");
        },
    };
}

/** Starts the app again when another tab signs in or out, so no tab goes on with the wrong record. */
export function watchPerson(restart: () => void, name = NAMES.person): void {
    window.addEventListener("storage", ({ key }) => {
        if (key === name) {
            restart();
        }
    });
}

function isSamePlayer(a: Person, b: Person): boolean {
    return a.provider === b.provider && a.providerId !== "" && a.providerId === b.providerId;
}

function savedPerson(name: string): Person | null {
    try {
        const {
            uid,
            name: called,
            provider,
            providerId,
        } = JSON.parse(localStorage.getItem(name) ?? "null") ?? {};

        return typeof uid === "string" && provider in PROVIDERS
            ? {
                  uid,
                  name: typeof called === "string" ? called : null,
                  provider,
                  providerId: String(providerId ?? ""),
              }
            : null;
    } catch {
        return null;
    }
}
