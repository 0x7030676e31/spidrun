import { type MasteryClaim, sanitizeProfile } from "@spidrun/core";
import { FirebaseError } from "firebase/app";
import {
    type AuthCredential,
    type AuthProvider,
    GithubAuthProvider,
    GoogleAuthProvider,
    linkWithCredential,
    linkWithPopup,
    OAuthProvider,
    signInAnonymously,
    signInWithCredential,
    signInWithPopup,
    signOut,
    type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import type { FirebaseHandles } from "./firebase";
import { saveProfile } from "./profileDoc";
import { appendEncoded, readAllEncoded } from "./runsLog";
import { readString, removeKey, writeString } from "./storage";

export type Provider = "google" | "github";

export const PENDING_MERGE_KEY = "spidrun:pendingMerge";
interface PendingMerge {
    uid: string | null;
    runs: string[];
    masteryClaims: MasteryClaim[];
}
function readPendingMerge(): PendingMerge | null {
    const raw = readString(PENDING_MERGE_KEY);
    if (!raw) return null;
    try {
        const data = JSON.parse(raw);
        // Versions before 0.12 stored just the encoded runs.
        if (!Array.isArray(data) && (typeof data.uid !== "string" || !data.uid)) return null;
        const runs: unknown = Array.isArray(data) ? data : data.runs;
        if (!Array.isArray(runs) || !runs.every((r) => typeof r === "string")) return null;
        return {
            runs,
            uid: typeof data.uid === "string" ? data.uid : null,
            masteryClaims: sanitizeProfile(data).masteryClaims,
        };
    } catch {
        return null;
    }
}
async function applyMerge(
    h: FirebaseHandles,
    uid: string,
    pending: PendingMerge,
    stash: string | null,
): Promise<void> {
    if (pending.masteryClaims.length) await saveProfile(h.db, uid, { masteryClaims: pending.masteryClaims });
    await appendEncoded(h.db, uid, pending.runs);
    if (readString(PENDING_MERGE_KEY) === stash) removeKey(PENDING_MERGE_KEY);
}

function authProvider(provider: Provider): AuthProvider {
    return provider === "google" ? new GoogleAuthProvider() : new GithubAuthProvider();
}

function isCredentialInUse(error: unknown): error is FirebaseError {
    return error instanceof FirebaseError && error.code === "auth/credential-already-in-use";
}

/** The provider-specific helpers don't check the provider, so pick one by its id. */
function credentialFromError(providerId: string, error: FirebaseError): AuthCredential | null {
    switch (providerId) {
        case GoogleAuthProvider.PROVIDER_ID:
            return GoogleAuthProvider.credentialFromError(error);
        case GithubAuthProvider.PROVIDER_ID:
            return GithubAuthProvider.credentialFromError(error);
        default:
            return OAuthProvider.credentialFromError(error);
    }
}

/**
 * The provider account already exists, so the guest can't be linked to it: carry the guest's runs
 * over into that account instead. Must run while the guest is still signed in, to read its log.
 */
async function mergeAfterConflict(
    h: FirebaseHandles,
    guest: User,
    error: FirebaseError,
    providerId: string,
    fallback: AuthCredential | null,
): Promise<User> {
    const credential = credentialFromError(providerId, error) ?? fallback;

    if (credential === null) {
        throw error;
    }

    const [guestRuns, profile] = await Promise.all([
        readAllEncoded(h.db, guest.uid),
        getDoc(doc(h.db, "users", guest.uid)),
    ]);

    return mergeGuestInto(h, guestRuns, credential, sanitizeProfile(profile.data() ?? {}).masteryClaims);
}

/**
 * Signs in with the credential and appends the guest's runs to that account's log. The runs are
 * stashed with the authenticated destination before any writes, so an append that
 * never commits is replayed by `replayPendingMerge` on the next start.
 */
export async function mergeGuestInto(
    h: FirebaseHandles,
    guestRuns: string[],
    credential: AuthCredential,
    masteryClaims: MasteryClaim[] = [],
): Promise<User> {
    // A pending merge must have a known destination before it can ever be replayed.
    const { user } = await signInWithCredential(h.auth, credential);
    const pending: PendingMerge = { runs: guestRuns, masteryClaims, uid: user.uid };
    const stash = JSON.stringify(pending);
    writeString(PENDING_MERGE_KEY, stash);
    await applyMerge(h, user.uid, pending, stash);
    return user;
}

/** Appends a stashed guest merge to the signed-in account. A no-op without a stash or for a guest. */
export async function replayPendingMerge(h: FirebaseHandles): Promise<void> {
    const pending = readPendingMerge();
    const user = h.auth.currentUser;

    if (pending === null || user === null || user.isAnonymous) {
        return;
    }

    if (pending.uid !== null && pending.uid !== user.uid) return;
    await applyMerge(h, user.uid, pending, readString(PENDING_MERGE_KEY));
}

/** The credential path, shared by tests and native sign-in: links a guest, or signs in. */
export async function signInOrLink(h: FirebaseHandles, credential: AuthCredential): Promise<User> {
    const current = h.auth.currentUser;

    if (current === null || !current.isAnonymous) {
        return (await signInWithCredential(h.auth, credential)).user;
    }

    try {
        return (await linkWithCredential(current, credential)).user;
    } catch (error) {
        if (isCredentialInUse(error)) {
            return mergeAfterConflict(h, current, error, credential.providerId, credential);
        }

        throw error;
    }
}

/** The web popup path: links a guest, or signs in. */
export async function signInWithProvider(h: FirebaseHandles, provider: Provider): Promise<User> {
    const current = h.auth.currentUser;
    const popupProvider = authProvider(provider);

    if (current === null || !current.isAnonymous) {
        return (await signInWithPopup(h.auth, popupProvider)).user;
    }

    try {
        return (await linkWithPopup(current, popupProvider)).user;
    } catch (error) {
        if (isCredentialInUse(error)) {
            return mergeAfterConflict(h, current, error, popupProvider.providerId, null);
        }

        throw error;
    }
}

export async function signInAsGuest(h: FirebaseHandles): Promise<User> {
    return (await signInAnonymously(h.auth)).user;
}

export async function signOutUser(h: FirebaseHandles): Promise<void> {
    await signOut(h.auth);
}
