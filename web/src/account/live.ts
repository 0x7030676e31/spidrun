import type { Entry, Run, SharedPlans, SharedPrefs } from "@spidrun/core";

/** Something saved in one tab that the others show too. */
export type News =
    | { runs: readonly Run[] }
    | { plans: SharedPlans }
    | { prefs: SharedPrefs }
    | { entries: readonly Entry[] };

/** The app's other tabs in this browser, which share the same store. */
export interface LiveSessions {
    /** Marks a session as being typed here until the returned function is called or the tab is gone. */
    hold(id: string): () => void;
    /** The sessions being typed in any tab. */
    held(): Promise<Set<string>>;
    tell(news: News): void;
    listen(hear: (news: News) => void): void;
}

export function browserTabs(name: string): LiveSessions {
    const prefix = `${name}/session/`;
    const channel = "BroadcastChannel" in globalThis ? new BroadcastChannel(`${name}/news`) : null;
    // Missing outside a secure context. A second tab then can't tell a session is still going.
    const locks: LockManager | undefined = navigator.locks;

    return {
        hold(id) {
            let release = (): void => {};
            const released = new Promise<void>((resolve) => {
                release = resolve;
            });

            locks?.request(prefix + id, () => released).catch(() => {});

            return release;
        },

        async held() {
            const names = (await locks?.query())?.held?.map((lock) => lock.name ?? "") ?? [];

            return new Set(
                names.filter((lock) => lock.startsWith(prefix)).map((lock) => lock.slice(prefix.length)),
            );
        },

        tell: (news) => channel?.postMessage(news),

        listen(hear) {
            channel?.addEventListener("message", (event: MessageEvent<News>) => hear(event.data));
        },
    };
}
