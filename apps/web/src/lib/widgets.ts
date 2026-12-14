import { App } from "@capacitor/app";
import { registerPlugin } from "@capacitor/core";
import type { StatsMetric, WidgetRange } from "@spidrun/core";
import { createEffect, on, onCleanup } from "solid-js";

export type WidgetKind = "streak" | "today" | "history" | "calendar" | "level";

/** What each plugin event carries. `widgetPlaced`: the person confirmed a widget the app asked to pin. */
export interface WidgetEvents {
    openRoute: { route: string };
    widgetPlaced: { kind: WidgetKind };
}

/** The app's own Android plugin; see android/app/src/main/java/com/spidrun/app/widgets. */
export interface WidgetsPlugin {
    save(o: { json: string }): Promise<void>;
    consumeLaunchRoute(): Promise<{ route: string | null }>;
    requestPin(o: {
        kind: WidgetKind;
        measure?: StatsMetric;
        range?: WidgetRange;
    }): Promise<{ supported: boolean }>;
    addListener(event: "openRoute", listener: (d: { route: string }) => void): Promise<{ remove(): void }>;
    /** The person confirmed a widget the app asked to pin. */
    addListener(
        event: "widgetPlaced",
        listener: (d: { kind: WidgetKind }) => void,
    ): Promise<{ remove(): void }>;
}

export const Widgets = registerPlugin<WidgetsPlugin>("Widgets");

/** Native only. Calls `listener` with each widget the launcher placed for the app; returns the unsubscribe. */
export function onWidgetPlaced(listener: (kind: WidgetKind) => void): () => void {
    const handle = Widgets.addListener("widgetPlaced", (d) => listener(d.kind));

    return () => {
        void handle.then((h) => h.remove());
    };
}

export const WIDGET_WRITE_DEBOUNCE_MS = 1000;

type PauseSubscriber = (listener: () => void) => () => void;

function onAppPause(listener: () => void): () => void {
    const handle = App.addListener("pause", listener);

    return () => {
        void handle.then((h) => h.remove());
    };
}

function report(error: unknown): void {
    console.error("Saving the widget snapshot failed", error);
}

/**
 * Native only, under a reactive owner. `payload` is the snapshot's JSON, or null until the data has loaded.
 * Writes after changes settle, at once on `flush()`, when the app goes to the background, and at once on the
 * first change after `runSaved()`: the saved run reaches the data a moment after it is saved.
 */
export function startWidgetSync(
    payload: () => string | null,
    plugin: WidgetsPlugin = Widgets,
    onPause: PauseSubscriber = onAppPause,
): { flush(): void; runSaved(): void } {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let writeNextAtOnce = false;

    const flush = (): void => {
        clearTimeout(timer);
        const json = payload();

        if (json !== null) {
            plugin.save({ json }).catch(report);
        }
    };

    createEffect(
        on(payload, (json) => {
            clearTimeout(timer);

            if (json === null) {
                return;
            }

            if (writeNextAtOnce) {
                writeNextAtOnce = false;
                flush();
            } else {
                timer = setTimeout(flush, WIDGET_WRITE_DEBOUNCE_MS);
            }
        }),
    );

    const stopPause = onPause(flush);

    onCleanup(() => {
        clearTimeout(timer);
        stopPause();
    });

    return {
        flush,
        runSaved() {
            writeNextAtOnce = true;
        },
    };
}

// Only the app's own paths: "/..." but not "//host".
const isAppRoute = (route: string): boolean => route.startsWith("/") && !route.startsWith("//");

/** Navigates to a widget tap's route: the one that started the app, then each one while it runs. */
export function followWidgetRoutes(
    navigate: (route: string) => void,
    plugin: WidgetsPlugin = Widgets,
): () => void {
    const go = (route: string | null): void => {
        if (route !== null && isAppRoute(route)) {
            navigate(route);
        }
    };
    const listener = plugin.addListener("openRoute", ({ route }) => go(route));
    listener.catch(report);

    plugin
        .consumeLaunchRoute()
        .then(({ route }) => go(route))
        .catch(report);

    return () => {
        listener.then((l) => l.remove()).catch(() => {});
    };
}
