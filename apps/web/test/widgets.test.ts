import { createRoot, createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    followWidgetRoutes,
    startWidgetSync,
    WIDGET_WRITE_DEBOUNCE_MS,
    type WidgetEvents,
    type WidgetsPlugin,
} from "../src/lib/widgets";

function fakePlugin(launchRoute: string | null = null) {
    let listener: ((d: { route: string }) => void) | null = null;
    let route = launchRoute;
    const plugin = {
        save: vi.fn(async (_o: { json: string }) => {}),
        consumeLaunchRoute: vi.fn(async () => {
            const r = route;
            route = null;
            return { route: r };
        }),
        requestPin: vi.fn(async () => ({ supported: true })),
        addListener: vi.fn(async <E extends keyof WidgetEvents>(_e: E, f: (d: WidgetEvents[E]) => void) => {
            listener = f as (d: WidgetEvents["openRoute"]) => void;
            return { remove: () => {} };
        }),
    } satisfies WidgetsPlugin;

    return { plugin, open: (r: string) => listener?.({ route: r }) };
}

const noPause = () => () => {};

describe("startWidgetSync", () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it("writes once after a burst of changes", () => {
        const { plugin } = fakePlugin();

        const [n, setN] = createSignal(1);
        const dispose = createRoot((d) => {
            startWidgetSync(() => String(n()), plugin, noPause);
            return d;
        });

        setN(2);
        setN(3);
        vi.advanceTimersByTime(WIDGET_WRITE_DEBOUNCE_MS);

        expect(plugin.save).toHaveBeenCalledTimes(1);
        expect(plugin.save).toHaveBeenCalledWith({ json: "3" });
        dispose();
    });

    it("writes at once on the first change after a run is saved", () => {
        const { plugin } = fakePlugin();
        const [n, setN] = createSignal(1);
        let sync: { runSaved(): void } | undefined;
        const dispose = createRoot((d) => {
            sync = startWidgetSync(() => String(n()), plugin, noPause);
            return d;
        });

        sync?.runSaved();
        setN(2);

        expect(plugin.save).toHaveBeenCalledWith({ json: "2" });
        dispose();
    });

    it("flush writes at once", () => {
        const { plugin } = fakePlugin();

        createRoot((dispose) => {
            const sync = startWidgetSync(() => "x", plugin, noPause);

            sync.flush();

            expect(plugin.save).toHaveBeenCalledWith({ json: "x" });
            dispose();
        });
    });

    it("writes when the app goes to the background", () => {
        const { plugin } = fakePlugin();
        let pause: () => void = () => {};

        createRoot((dispose) => {
            startWidgetSync(
                () => "y",
                plugin,
                (f) => {
                    pause = f;
                    return () => {};
                },
            );

            pause();

            expect(plugin.save).toHaveBeenCalledWith({ json: "y" });
            dispose();
        });
    });

    it("writes nothing before the data has loaded", () => {
        const { plugin } = fakePlugin();

        createRoot((dispose) => {
            const sync = startWidgetSync(() => null, plugin, noPause);

            vi.advanceTimersByTime(WIDGET_WRITE_DEBOUNCE_MS * 2);
            sync.flush();

            expect(plugin.save).not.toHaveBeenCalled();
            dispose();
        });
    });
});

describe("followWidgetRoutes", () => {
    it("navigates to the launch route once", async () => {
        const { plugin } = fakePlugin("/stats#calendar");
        const navigate = vi.fn();

        followWidgetRoutes(navigate, plugin);
        await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith("/stats#calendar"));

        followWidgetRoutes(navigate, plugin);
        await Promise.resolve();
        await Promise.resolve();

        expect(navigate).toHaveBeenCalledTimes(1);
    });

    it("follows openRoute while running", async () => {
        const { plugin, open } = fakePlugin();
        const navigate = vi.fn();

        followWidgetRoutes(navigate, plugin);
        await vi.waitFor(() => expect(plugin.addListener).toHaveBeenCalled());
        open("/profile");

        expect(navigate).toHaveBeenCalledWith("/profile");
    });

    it("shrugs off a missing plugin", async () => {
        const missing = new Error("not implemented");
        const plugin = {
            ...fakePlugin().plugin,
            consumeLaunchRoute: vi.fn(() => Promise.reject(missing)),
            addListener: vi.fn(() => Promise.reject(missing)),
        };
        const unhandled = vi.fn();
        process.on("unhandledRejection", unhandled);
        vi.spyOn(console, "error").mockImplementation(() => {});

        const stop = followWidgetRoutes(vi.fn(), plugin);
        stop();
        await new Promise((resolve) => setTimeout(resolve, 0));

        process.off("unhandledRejection", unhandled);
        expect(unhandled).not.toHaveBeenCalled();
    });

    it("ignores routes that aren't the app's", async () => {
        const { plugin, open } = fakePlugin("https://evil.example");
        const navigate = vi.fn();

        followWidgetRoutes(navigate, plugin);
        await vi.waitFor(() => expect(plugin.addListener).toHaveBeenCalled());
        open("//evil.example/x");
        open("stats");

        expect(navigate).not.toHaveBeenCalled();
    });
});
