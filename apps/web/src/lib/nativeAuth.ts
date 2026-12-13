import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { type AuthCredential, GithubAuthProvider, GoogleAuthProvider, type User } from "firebase/auth";

import { type Provider, signInOrLink } from "./auth";
import type { FirebaseHandles } from "./firebase";

/** The tokens the native sign-in brings back. */
export interface NativeTokens {
    idToken?: string;
    accessToken?: string;
}

/** Google signs in with its ID token, GitHub with its access token. */
export function credentialFor(provider: Provider, tokens: NativeTokens | null): AuthCredential {
    if (provider === "google" && tokens?.idToken !== undefined) {
        return GoogleAuthProvider.credential(tokens.idToken);
    }

    if (provider === "github" && tokens?.accessToken !== undefined) {
        return GithubAuthProvider.credential(tokens.accessToken);
    }

    throw new Error(`The ${provider} sign-in brought back no token`);
}

/**
 * Signs in through the system's account picker, then hands the credential to the web SDK, which
 * links a guest or signs in the same way as on the website.
 */
export async function signInNative(h: FirebaseHandles, provider: Provider): Promise<User> {
    const result =
        provider === "google"
            ? await FirebaseAuthentication.signInWithGoogle()
            : await FirebaseAuthentication.signInWithGithub();

    return signInOrLink(h, credentialFor(provider, result.credential));
}

/** Forgets the native account too, so the next sign-in offers the account picker again. */
export async function signOutNative(): Promise<void> {
    await FirebaseAuthentication.signOut();
}
