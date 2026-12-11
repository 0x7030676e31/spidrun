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
    user?: AppUser;
    pi?: PiDigits;
}

const fullPi = createPiDigits(piText.trim());

/** Renders `ui` with in-memory app state. `updateProfile` applies its patch; `saveRun` only records calls. */
export function renderWithAppState(ui: () => JSX.Element, overrides: AppStateOverrides = {}) {
    const [runs, setRuns] = createSignal<RunRecord[]>(overrides.runs ?? []);
    const [profile, setProfile] = createSignal<Profile>({ ...defaultProfile(), ...overrides.profile });
    const now = overrides.now ?? new Date();
    const user = overrides.user ?? { uid: "test-user", isAnonymous: true };
    const pi = overrides.pi ?? fullPi;

    const saveRun = vi.fn<(record: RunRecord) => void>();
    const updateProfile = vi.fn((patch: Partial<Profile>) => {
        setProfile((current) => ({ ...current, ...patch }));
    });

    const result = render(() => {
        const state: AppState = {
            ...createDerivedState(runs, profile, () => now),
            user: () => user,
            handles: null,
            pi: () => pi,
            saveRun,
            updateProfile,
        };

        return <AppStateContext.Provider value={state}>{ui()}</AppStateContext.Provider>;
    });

    return { ...result, saveRun, updateProfile, setRuns, setProfile };
}
