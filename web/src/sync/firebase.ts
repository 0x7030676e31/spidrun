import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { FirebaseError, initializeApp } from "firebase/app";
import {
    type AuthCredential,
    browserLocalPersistence,
    browserPopupRedirectResolver,
    connectAuthEmulator,
    deleteUser,
    GithubAuthProvider,
    GoogleAuthProvider,
    indexedDBLocalPersistence,
    initializeAuth,
    reauthenticateWithCredential,
    reauthenticateWithPopup,
    signInWithCredential,
    signInWithPopup,
    signOut,
    type User,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore/lite";

import { isNative } from "../lib/platform";
import type { Cloud } from "./cloud";
import { firestoreCloud } from "./firestore";
import { type Person, type Provider, SignInError, type SignInProblem } from "./identity";

export interface FirebaseSettings {
    apiKey: string;
    authDomain: string;
    projectId: string;
    appId?: string;
    /** Talks to the emulators on this computer instead. */
    emulated: boolean;
}

const PROBLEMS: Readonly<Record<string, SignInProblem>> = {
    "auth/popup-closed-by-user": "closed",
    "auth/cancelled-popup-request": "closed",
    "auth/user-cancelled": "closed",
    "auth/network-request-failed": "away",
    "auth/popup-blocked": "blocked",
    "auth/account-exists-with-different-credential": "provider",
    "auth/user-mismatch": "person",
};

/** Signing in with Firebase: in a window on the website, through the system's own picker on Android. */
export function connectFirebase({ emulated, ...options }: FirebaseSettings) {
    const app = initializeApp(options);
    const db = getFirestore(app);
    const auth = initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
        ...(isNative() ? {} : { popupRedirectResolver: browserPopupRedirectResolver }),
    });

    if (emulated) {
        connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
        connectFirestoreEmulator(db, "127.0.0.1", 8080);
    }

    const current = async (): Promise<User | null> => {
        await auth.authStateReady();

        return auth.currentUser;
    };

    return {
        async signIn(provider: Provider): Promise<Person> {
            const { user } = await explained(async () =>
                isNative()
                    ? signInWithCredential(auth, await nativeCredential(provider))
                    : signInWithPopup(auth, providerFor(provider)),
            );

            const own = user.providerData.find(
                ({ providerId }) => providerId === providerFor(provider).providerId,
            );

            return { uid: user.uid, name: user.displayName, provider, providerId: own?.uid ?? "" };
        },

        confirm: ({ provider }: Person) =>
            explained(async () => {
                const user = await current();

                if (user === null) {
                    throw new Error("nobody is signed in");
                }

                await (isNative()
                    ? reauthenticateWithCredential(user, await nativeCredential(provider))
                    : reauthenticateWithPopup(user, providerFor(provider)));
            }),

        async signOut(): Promise<void> {
            await signOut(auth);

            // The system's picker remembers its account separately.
            if (isNative()) {
                await FirebaseAuthentication.signOut();
            }
        },

        async remove(): Promise<void> {
            const user = await current();

            if (user !== null) {
                await deleteUser(user);
            }
        },

        cloud: (uid: string): Cloud => firestoreCloud(db, uid, async () => (await current())?.uid === uid),
    };
}

function providerFor(provider: Provider): GoogleAuthProvider | GithubAuthProvider {
    return provider === "google" ? new GoogleAuthProvider() : new GithubAuthProvider();
}

async function nativeCredential(provider: Provider): Promise<AuthCredential> {
    if (provider === "google") {
        const { credential } = await FirebaseAuthentication.signInWithGoogle();

        return GoogleAuthProvider.credential(credential?.idToken);
    }

    const { credential } = await FirebaseAuthentication.signInWithGithub();

    return GithubAuthProvider.credential(credential?.accessToken ?? "");
}

async function explained<T>(ask: () => Promise<T>): Promise<T> {
    try {
        return await ask();
    } catch (error) {
        const code = error instanceof FirebaseError ? error.code : "";
        // Android's picker only says so in words.
        const isClosed = error instanceof Error && /cancell?ed/i.test(error.message);

        throw new SignInError(PROBLEMS[code] ?? (isClosed ? "closed" : "failed"), error);
    }
}
