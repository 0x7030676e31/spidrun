import { type JSX, Show } from "solid-js";

import { useAppState } from "../../state/AppState";
import Rho from "../Rho/Rho";
import styles from "./LoadStatus.module.scss";

/** Explains why runs can't start yet, until the user's runs and profile have arrived. */
export default function LoadStatus(): JSX.Element {
    const app = useAppState();

    return (
        <Show when={!app.loaded()}>
            <p class={styles.status} role="status">
                <Rho mood={app.loadFailed() ? "oops" : "running"} size={40} />
                {app.loadFailed() ? "Couldn't load your data" : "Loading your data..."}
            </p>
        </Show>
    );
}
