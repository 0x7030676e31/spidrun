import { type Cloud, CloudError } from "./cloud";
import type { FirebaseSettings } from "./firebase";
import type { Identity } from "./identity";

const EMULATED: FirebaseSettings = {
    apiKey: "demo",
    authDomain: "127.0.0.1",
    projectId: "demo-spidrun",
    emulated: true,
};

// The build replaces each `import.meta.env.NAME` as it is written here, so they can't be taken apart.
function settings(): FirebaseSettings | null {
    if (import.meta.env.VITE_USE_EMULATORS === "true") {
        return EMULATED;
    }

    const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
    const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
    const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
    const appId = import.meta.env.VITE_FIREBASE_APP_ID;

    return apiKey && authDomain && projectId
        ? { apiKey, authDomain, projectId, ...(appId ? { appId } : {}), emulated: false }
        : null;
}

/** Signing in on this device, or null in a build without a Firebase project. Firebase is loaded when first needed. */
export function deviceIdentity(): Identity | null {
    const found = settings();

    if (found === null) {
        return null;
    }

    type Firebase = ReturnType<typeof import("./firebase").connectFirebase>;
    let loading: Promise<Firebase> | null = null;

    const firebase = (): Promise<Firebase> => {
        loading ??= import("./firebase").then(({ connectFirebase }) => connectFirebase(found));
        // A failed download can be tried again.
        loading.catch(() => {
            loading = null;
        });

        return loading;
    };

    return {
        prepare: () => void firebase().catch(() => {}),
        signIn: async (provider) => (await firebase()).signIn(provider),
        confirm: async (person) => (await firebase()).confirm(person),
        signOut: async () => (await firebase()).signOut(),
        remove: async () => (await firebase()).remove(),
        cloud: (uid) => lazyCloud(async () => (await firebase()).cloud(uid)),
    };
}

/** A cloud whose code arrives with the first call. */
function lazyCloud(load: () => Promise<Cloud>): Cloud {
    let cloud: Promise<Cloud> | null = null;

    const get = async (): Promise<Cloud> => {
        cloud ??= load();

        try {
            return await cloud;
        } catch (error) {
            cloud = null;
            throw new CloudError("away", error);
        }
    };

    return {
        open: async () => (await get()).open(),
        exists: async () => (await get()).exists(),
        changes: async (since, ledger) => (await get()).changes(since, ledger),
        addRuns: async (part, runs) => (await get()).addRuns(part, runs),
        putSetting: async (name, value, rev) => (await get()).putSetting(name, value, rev),
        addEntry: async (entry, nth) => (await get()).addEntry(entry, nth),
        erase: async () => (await get()).erase(),
    };
}
