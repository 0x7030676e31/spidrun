import type { Run } from "@spidrun/core";

/** The app's other tabs in this browser, which share the same store. */
export interface LiveSessions {
    /** Marks a session as being typed here until the returned function is called or the tab is gone. */
    hold(id: string): () => void;
    /** The sessions being typed in any tab. */
    held(): Promise<Set<string>>;
    tell(run: Run): void;
    listen(hear: (run: Run) => void): void;
}

export function browserTabs(name: string): LiveSessions {
    const prefix = `${name}/session/`;
    const channel = "BroadcastChannel" in globalThis ? new BroadcastChannel(`${name}/runs`) : null;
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

        tell: (run) => channel?.postMessage(run),

        listen(hear) {
            channel?.addEventListener("message", (event: MessageEvent<Run>) => hear(event.data));
        },
    };
}
