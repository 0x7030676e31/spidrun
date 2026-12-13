import { App } from "@capacitor/app";

/** Calls the listener each time the app returns to the foreground; returns a way to stop. */
export function onAppResume(listener: () => void): () => void {
    const handle = App.addListener("resume", listener);

    return () => {
        void handle.then((h) => h.remove());
    };
}
