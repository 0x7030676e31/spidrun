import { Button } from "../ui/Button";
import styles from "./Failed.module.scss";

/** Shown when the digits or the saved progress couldn't be read, which leaves nothing to play with. */
export function Failed(props: { onRetry: () => void }) {
    return (
        <main class={styles.page} role="alert">
            <h1>Spidrun couldn't start</h1>
            <p>Check your connection and that this browser may store data.</p>
            <Button kind="main" onClick={() => props.onRetry()}>
                Try again
            </Button>
        </main>
    );
}
