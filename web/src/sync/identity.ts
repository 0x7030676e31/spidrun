import type { Cloud } from "./cloud";

export type Provider = "google" | "github";

export const PROVIDERS: Readonly<Record<Provider, string>> = { google: "Google", github: "GitHub" };

/** Whoever is signed in on this device. */
export interface Person {
    uid: string;
    /** As the provider has it. */
    name: string | null;
    provider: Provider;
    /** Their id with the provider. It stays the same when an account here is deleted and made again. */
    providerId: string;
}

/** Why signing in didn't work. `closed` is the player's own choice, so nothing is said about it. */
export type SignInProblem = "closed" | "away" | "blocked" | "provider" | "person" | "failed";

export class SignInError extends Error {
    constructor(
        readonly problem: SignInProblem,
        cause?: unknown,
    ) {
        super(`could not sign in: ${problem}`, { cause });
    }
}

/** Signing in and out. Failures are a `SignInError`. */
export interface Identity {
    /** Gets ready ahead of a press. Browsers only let a window open right after one. */
    prepare(): void;
    signIn(provider: Provider): Promise<Person>;
    /** Asks who it is once more, as deleting an account requires. */
    confirm(person: Person): Promise<void>;
    signOut(): Promise<void>;
    /** Deletes the sign-in itself, right after `confirm`. */
    remove(): Promise<void>;
    cloud(uid: string): Cloud;
}
