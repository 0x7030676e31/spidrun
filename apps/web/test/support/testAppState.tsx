import { render } from "@solidjs/testing-library";
import { createPiDigits, defaultProfile, type PiDigits, type Profile, type RunRecord } from "@spidrun/core";
import piText from "@spidrun/core/data/pi-100k.txt?raw";
import { createSignal, type JSX } from "solid-js";
import { vi } from "vitest";

import { type AppState, AppStateContext, type AppUser, createDerivedState } from "../../src/state/AppState";

interface AppStateOverrides {
    runs?: RunRecord[];
    profile?: Partial<Profile>;
    now?: Date;
    user?: AppUser | null;
    pi?: PiDigits;
    loaded?: boolean;
    loadFailed?: boolean;
}

const fullPi = createPiDigits(piText.trim());

/** Renders `ui` with in-memory app state. `updateProfile` merges its patch like Firestore; `saveRun` only records calls. */
export function renderWithAppState(ui: () => JSX.Element, overrides: AppStateOverrides = {}) {
    const [runs, setRuns] = createSignal<RunRecord[]>(overrides.runs ?? []);
    const [profile, setProfile] = createSignal<Profile>({ ...defaultProfile(), ...overrides.profile });
    const [now, setNow] = createSignal(overrides.now ?? new Date());
    const user =
        overrides.user === undefined
            ? { uid: "test-user", isAnonymous: true, displayName: null, email: null, provider: null }
            : overrides.user;
    const [pi, setPi] = createSignal<PiDigits | undefined>("pi" in overrides ? overrides.pi : fullPi);

    const saveRun = vi.fn<(record: RunRecord) => void>();
    // Mirrors saveProfile's setDoc merge: layouts merge per chunk, other fields are replaced.
    const updateProfile = vi.fn((patch: Partial<Profile>) => {
        setProfile((current) => ({
            ...current,
            ...patch,
            layouts: { ...current.layouts, ...patch.layouts },
        }));
    });

    const result = render(() => {
        const state: AppState = {
            ...createDerivedState(runs, profile, now),
            user: () => user,
            handles: null,
            loaded: () => overrides.loaded ?? true,
            loadFailed: () => overrides.loadFailed ?? false,
            pi,
            saveRun,
            updateProfile,
        };

        return <AppStateContext.Provider value={state}>{ui()}</AppStateContext.Provider>;
    });

    return { ...result, saveRun, updateProfile, setRuns, setProfile, setPi, setNow };
}
