import { type JSX, Show } from "solid-js";

import { useAppState } from "../../state/AppState";

/** Explains why runs can't start yet, until the user's runs and profile have arrived. */
export default function LoadStatus(): JSX.Element {
    const app = useAppState();

    return (
        <Show when={!app.loaded()}>
            <p role="status">{app.loadFailed() ? "Couldn't load your data" : "Loading your data..."}</p>
        </Show>
    );
}
