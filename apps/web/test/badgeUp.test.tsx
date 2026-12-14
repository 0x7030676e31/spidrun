import { createRoot, createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";

import { createBadgeUp } from "../src/components/Badge/createBadgeUp";
import type { AppUser } from "../src/state/AppState";

const user = (uid: string): AppUser => ({
    uid,
    isAnonymous: false,
    displayName: null,
    email: null,
    provider: null,
});

describe("live badge changes", () => {
    it("celebrates only advances after load for the same account", () => {
        vi.useFakeTimers();

        try {
            const scenario = createRoot((dispose) => {
                const [loaded, setLoaded] = createSignal(false);
                const [account, setAccount] = createSignal(user("a"));
                const [level, setLevel] = createSignal(1);
                const badge = createBadgeUp({
                    loaded,
                    user: account,
                    level: () => ({ level: level(), into: 0, needed: 100 }),
                });

                return { dispose, setLoaded, setAccount, setLevel, badge };
            });

            const { dispose, setLoaded, setAccount, setLevel, badge } = scenario;
            try {
                setLevel(99);
                setLoaded(true);
                expect(badge()).toBeNull();

                setLevel(100);
                expect(badge()).toEqual({ level: 100, change: "cut" });
                vi.advanceTimersByTime(1200);
                expect(badge()).toBeNull();

                setAccount(user("b"));
                setLevel(1);
                expect(badge()).toBeNull();
            } finally {
                dispose();
            }
        } finally {
            vi.useRealTimers();
        }
    });
});
