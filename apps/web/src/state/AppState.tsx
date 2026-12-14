import {
    allTimeBest,
    type BreaksSetting,
    bestSegments,
    boughtFreezeDays,
    type ChunkDoc,
    computeStreak,
    type DayKey,
    type DaySummary,
    dayKeyAt,
    decimalsBalance,
    defaultProfile,
    doneThreshold,
    type LevelProgress,
    learningFrontier,
    legendaryTimes,
    levelOf,
    masteryPoints,
    type PiDigits,
    type Profile,
    personalBest,
    type RunRecord,
    referenceBest,
    type StreakInfo,
    summarizeChunkProgress,
    summarizeDay,
    widgetSnapshot,
    xpOf,
} from "@spidrun/core";
import { onIdTokenChanged, type User } from "firebase/auth";
import type { Unsubscribe } from "firebase/firestore";
import {
    type Accessor,
    batch,
    createContext,
    createEffect,
    createMemo,
    createResource,
    createSignal,
    onCleanup,
    type ParentProps,
    useContext,
} from "solid-js";

import { type Provider, replayPendingMerge, signInAsGuest } from "../lib/auth";
import { type FirebaseHandles, initFirebase } from "../lib/firebase";
import { loadPi } from "../lib/pi";
import { isNative } from "../lib/platform";
import { saveProfile, subscribeProfile } from "../lib/profileDoc";
import { appendEncoded, appendRun, subscribeRuns } from "../lib/runsLog";
import { clearSnapshot, loadSnapshot, saveSnapshot } from "../lib/snapshot";
import { applyPalette, applyTheme } from "../lib/theme";
import { flushUnsavedRuns, stashUnsavedRun } from "../lib/unsavedRuns";
import { startWidgetSync } from "../lib/widgets";

export interface DerivedState {
    runs: Accessor<RunRecord[]>;
    profile: Accessor<Profile>;
    today: Accessor<DayKey>;
    summaries: Accessor<Map<DayKey, DaySummary>>;
    todaySummary: Accessor<DaySummary>;
    streak: Accessor<StreakInfo>;
    allTimeBest: Accessor<number>;
    referenceBest: Accessor<number>;
    threshold: Accessor<number>;
    pb: Accessor<RunRecord | null>;
    bestSegments: Accessor<number[]>;
    chunks: Accessor<Map<number, ChunkDoc>>;
    completedChunks: Accessor<ReadonlySet<number>>;
    frontier: Accessor<number | null>;
    /** Fastest passing Legendary time by chunk, in milliseconds. */
    legendary: Accessor<ReadonlyMap<number, number>>;
    /** Every credited digit ever typed. */
    xp: Accessor<number>;
    level: Accessor<LevelProgress>;
    /** Mastery points by chunk. */
    points: Accessor<Map<number, number>>;
    decimals: Accessor<number>;
}

export interface AppUser {
    uid: string;
    isAnonymous: boolean;
    displayName: string | null;
    email: string | null;
    /** The first linked sign-in provider; null for guests. */
    provider: Provider | null;
}

const PROVIDERS: Record<string, Provider> = { "google.com": "google", "github.com": "github" };

function toAppUser(user: User): AppUser {
    return {
        uid: user.uid,
        isAnonymous: user.isAnonymous,
        displayName: user.displayName,
        email: user.email,
        provider: PROVIDERS[user.providerData[0]?.providerId ?? ""] ?? null,
    };
}

export interface AppState extends DerivedState {
    user: Accessor<AppUser | null>;
    /** Null when rendered without Firebase, as in screen tests. */
    handles: FirebaseHandles | null;
    /** True once the runs and the profile have both arrived for the current user. Writes that build on them must wait. */
    loaded: Accessor<boolean>;
    /** True when a listener failed, so `loaded` won't become true on its own. */
    loadFailed: Accessor<boolean>;
    /** Undefined until the digits have loaded. */
    pi: Accessor<PiDigits | undefined>;
    /** Fire and forget: the listeners deliver the write at once, even offline. Failures are logged. */
    saveRun(record: RunRecord): void;
    updateProfile(patch: Partial<Profile>): void;
}

const NOW_REFRESH_MS = 60_000;

/** Must run under a reactive owner, e.g. inside a component. */
export function createDerivedState(
    runs: Accessor<RunRecord[]>,
    profile: Accessor<Profile>,
    now: Accessor<Date>,
): DerivedState {
    const today = createMemo(() => dayKeyAt(now(), profile().rollover));

    const summaries = createMemo(() => {
        const byDay = new Map<DayKey, RunRecord[]>();

        for (const run of runs()) {
            byDay.set(run.localDay, [...(byDay.get(run.localDay) ?? []), run]);
        }

        return new Map([...byDay].map(([day, dayRuns]) => [day, summarizeDay(day, dayRuns)]));
    });

    const reference = createMemo(() => referenceBest(runs(), profile().referenceBest));

    const chunkProgress = createMemo(() => {
        const settings = new Map<number, BreaksSetting>(
            Object.entries(profile().layouts).map(([chunk, setting]) => [Number(chunk), setting]),
        );

        return summarizeChunkProgress(runs(), settings);
    });

    const legendary = createMemo(() => legendaryTimes(runs()));
    const completedChunks = createMemo(() => new Set([...chunkProgress().completed, ...legendary().keys()]));
    const xp = createMemo(() => xpOf(runs()));

    return {
        runs,
        profile,
        today,
        summaries,
        todaySummary: createMemo(() => summaries().get(today()) ?? summarizeDay(today(), [])),
        streak: createMemo(() =>
            computeStreak([...summaries().values()], today(), boughtFreezeDays(profile())),
        ),
        allTimeBest: createMemo(() => allTimeBest(runs())),
        referenceBest: reference,
        threshold: createMemo(() => doneThreshold(reference())),
        pb: createMemo(() => personalBest(runs())),
        bestSegments: createMemo(() => bestSegments(runs())),
        chunks: () => chunkProgress().chunks,
        completedChunks,
        frontier: createMemo(() => learningFrontier(completedChunks())),
        legendary,
        xp,
        level: createMemo(() => levelOf(xp())),
        points: createMemo(() => masteryPoints(runs())),
        decimals: createMemo(() => decimalsBalance(runs(), profile())),
    };
}

export interface LoadTracker {
    loaded: Accessor<boolean>;
    failed: Accessor<boolean>;
    reset(): void;
    runsArrived(): void;
    profileArrived(): void;
    fail(): void;
}

/** Must run under a reactive owner, e.g. inside a component. */
export function createLoadTracker(): LoadTracker {
    const [runsIn, setRunsIn] = createSignal(false);
    const [profileIn, setProfileIn] = createSignal(false);
    const [failed, setFailed] = createSignal(false);

    return {
        loaded: () => runsIn() && profileIn(),
        failed,
        reset() {
            batch(() => {
                setRunsIn(false);
                setProfileIn(false);
                setFailed(false);
            });
        },
        runsArrived: () => setRunsIn(true),
        profileArrived: () => setProfileIn(true),
        fail: () => setFailed(true),
    };
}

export const AppStateContext = createContext<AppState>();

export function useAppState(): AppState {
    const state = useContext(AppStateContext);

    if (state === undefined) {
        throw new Error("useAppState must be used inside an AppStateProvider");
    }

    return state;
}

function logFailure(what: string) {
    return (error: unknown) => console.warn(`${what} failed`, error);
}

/** Wires Firebase into the app: signs in a guest when nobody is signed in, and follows the user's data. */
export function AppStateProvider(props: ParentProps<{ handles?: FirebaseHandles }>) {
    const h = props.handles ?? initFirebase();
    const [user, setUser] = createSignal<AppUser | null>(null);
    // Last launch's data shows at once; the listeners replace it, or follow() drops it for another user.
    const cached = loadSnapshot();
    const [runs, setRuns] = createSignal<RunRecord[]>(cached?.runs ?? []);
    const [profile, setProfile] = createSignal<Profile>(cached?.profile ?? defaultProfile());
    const load = createLoadTracker();
    const [now, setNow] = createSignal(new Date());
    const [pi] = createResource(() =>
        loadPi().catch((error: unknown) => {
            logFailure("loading pi")(error);
            throw error;
        }),
    );

    const timer = setInterval(() => setNow(new Date()), NOW_REFRESH_MS);
    onCleanup(() => clearInterval(timer));

    let guestSignIn: Promise<User> | null = null;

    function ensureGuest(): Promise<User> {
        guestSignIn ??= signInAsGuest(h).finally(() => {
            guestSignIn = null;
        });

        return guestSignIn;
    }

    /** Waits for the persisted session first, so a returning user isn't replaced by a new guest. */
    function signInGuestIfNobody(): void {
        h.auth
            .authStateReady()
            .then(() => h.auth.currentUser ?? ensureGuest())
            .catch(logFailure("guest sign-in"));
    }

    // A first launch offline can't create the guest, so try again once the network is back.
    window.addEventListener("online", signInGuestIfNobody);
    onCleanup(() => window.removeEventListener("online", signInGuestIfNobody));

    async function currentUid(): Promise<string> {
        await h.auth.authStateReady();

        return (h.auth.currentUser ?? (await ensureGuest())).uid;
    }

    let listeners: Unsubscribe[] = [];
    // Undefined until the first auth event, so a first "nobody signed in" still triggers the guest sign-in.
    let followedUid: string | null | undefined;

    function stopListening(): void {
        for (const unsubscribe of listeners) {
            unsubscribe();
        }

        listeners = [];
    }

    function follow(uid: string | null): void {
        stopListening();
        followedUid = uid;

        const known = uid === null ? null : loadSnapshot(uid);

        batch(() => {
            setRuns(known?.runs ?? []);
            setProfile(known?.profile ?? defaultProfile());
            load.reset();
        });

        if (uid === null) {
            clearSnapshot();
            signInGuestIfNobody();

            return;
        }

        const remember = (): void => saveSnapshot(uid, runs(), profile());

        listeners = [
            subscribeRuns(
                h.db,
                uid,
                (next) => {
                    batch(() => {
                        setRuns(next);
                        load.runsArrived();
                    });
                    remember();
                },
                (error) => {
                    load.fail();
                    logFailure("the runs listener")(error);
                },
            ),
            subscribeProfile(
                h.db,
                uid,
                (next) => {
                    batch(() => {
                        setProfile(next);
                        load.profileArrived();
                    });
                    remember();
                },
                (error) => {
                    load.fail();
                    logFailure("the profile listener")(error);
                },
            ),
        ];
    }

    // The ID token listener, unlike onAuthStateChanged, also fires when a guest is linked to a
    // provider, which keeps the uid but changes isAnonymous.
    const stopAuth = onIdTokenChanged(h.auth, (next) => {
        const current = user();

        if (
            next?.uid !== current?.uid ||
            next?.isAnonymous !== current?.isAnonymous ||
            next?.displayName !== current?.displayName
        ) {
            setUser(next === null ? null : toAppUser(next));
        }

        if (next !== null) {
            flushUnsavedRuns((encoded) => appendEncoded(h.db, next.uid, encoded)).catch(
                logFailure("saving stashed runs"),
            );
        }

        if (next !== null && !next.isAnonymous) {
            replayPendingMerge(h).catch(logFailure("replaying the guest merge"));
        }

        const uid = next?.uid ?? null;

        if (uid !== followedUid) {
            follow(uid);
        }
    });

    onCleanup(() => {
        stopAuth();
        stopListening();
    });

    // Waits for the real profile, so the default doesn't overwrite the theme and palette index.html applied.
    createEffect(() => {
        if (load.loaded()) {
            applyTheme(profile().theme);
            applyPalette(profile().palette);
        }
    });

    const derived = createDerivedState(runs, profile, now);

    // The home-screen widgets read this; it follows the data and the day, not the minute.
    const widgetSync = isNative()
        ? startWidgetSync(() =>
              load.loaded()
                  ? JSON.stringify(
                        widgetSnapshot(
                            {
                                runs: runs(),
                                summaries: derived.summaries(),
                                profile: profile(),
                                referenceBest: derived.referenceBest(),
                                today: derived.today(),
                            },
                            new Date(),
                        ),
                    )
                  : null,
          )
        : null;

    const state: AppState = {
        ...derived,
        user,
        handles: h,
        loaded: load.loaded,
        loadFailed: load.failed,
        pi: () => (pi.state === "ready" ? pi() : undefined),

        /** Without a user, or if the append fails, the run is stashed until the auth listener flushes it. */
        saveRun(record) {
            const uid = h.auth.currentUser?.uid;

            if (uid === undefined) {
                stashUnsavedRun(record);
                signInGuestIfNobody();

                return;
            }

            widgetSync?.runSaved();
            appendRun(h.db, uid, record).catch((error: unknown) => {
                stashUnsavedRun(record);
                logFailure("saving a run")(error);
            });
        },

        updateProfile(patch) {
            currentUid()
                .then((uid) => saveProfile(h.db, uid, patch))
                .catch(logFailure("saving the profile"));
        },
    };

    return <AppStateContext.Provider value={state}>{props.children}</AppStateContext.Provider>;
}
