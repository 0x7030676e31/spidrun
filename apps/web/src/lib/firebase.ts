import { type FirebaseApp, initializeApp } from "firebase/app";
import { type Auth, connectAuthEmulator, getAuth } from "firebase/auth";
import {
    connectFirestoreEmulator,
    type Firestore,
    initializeFirestore,
    memoryLocalCache,
    persistentLocalCache,
    persistentMultipleTabManager,
} from "firebase/firestore";

export interface FirebaseHandles {
    app: FirebaseApp;
    auth: Auth;
    db: Firestore;
}

const EMULATOR_PROJECT_ID = "demo-spidrun";

function hasIndexedDb(): boolean {
    return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

/** Partial so tests can pass only the flags they need. `appName` lets them run independent instances. */
export function initFirebase(
    env: Partial<ImportMetaEnv> = import.meta.env,
    appName?: string,
): FirebaseHandles {
    const useEmulators = env.VITE_USE_EMULATORS === "true";
    const options = useEmulators
        ? { apiKey: "demo-api-key", projectId: EMULATOR_PROJECT_ID, authDomain: "127.0.0.1" }
        : {
              apiKey: env.VITE_FIREBASE_API_KEY,
              authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
              projectId: env.VITE_FIREBASE_PROJECT_ID,
              appId: env.VITE_FIREBASE_APP_ID,
          };
    const app = initializeApp(options, appName);

    const auth = getAuth(app);
    const db = initializeFirestore(app, {
        ignoreUndefinedProperties: true,
        localCache: hasIndexedDb()
            ? persistentLocalCache({ tabManager: persistentMultipleTabManager() })
            : memoryLocalCache(),
    });

    if (useEmulators) {
        connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
        connectFirestoreEmulator(db, "127.0.0.1", 8080);
    }

    return { app, auth, db };
}
