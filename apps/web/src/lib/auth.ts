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

import type { FirebaseHandles } from "./firebase";
import { appendEncoded, readAllEncoded } from "./runsLog";

export type Provider = "google" | "github";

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

    const guestRuns = await readAllEncoded(h.db, guest.uid);

    return mergeGuestInto(h, guestRuns, credential);
}

/** Signs in with the credential and appends the guest's runs to that account's log. */
export async function mergeGuestInto(
    h: FirebaseHandles,
    guestRuns: string[],
    credential: AuthCredential,
): Promise<User> {
    const { user } = await signInWithCredential(h.auth, credential);
    await appendEncoded(h.db, user.uid, guestRuns);

    return user;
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
