interface ImportMetaEnv {
    readonly VITE_USE_EMULATORS?: string;
    readonly VITE_FIREBASE_API_KEY?: string;
    readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
    readonly VITE_FIREBASE_PROJECT_ID?: string;
    readonly VITE_FIREBASE_APP_ID?: string;
}

/** Semver from the root package.json, set at build time. */
declare const __APP_VERSION__: string;
/** True only in builds for trying things out. Code behind it is left out of every other build. */
declare const __DEV_UI__: boolean;
/** Short hash of the commit the app was built from. */
declare const __APP_COMMIT__: string;
