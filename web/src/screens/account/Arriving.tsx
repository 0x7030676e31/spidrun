import { Rho } from "../../ui/Rho";
import styles from "./Arriving.module.scss";

/** While what is in the account comes to a device that has nothing yet. */
export function Arriving() {
    return (
        <main class={styles.page} aria-live="polite">
            <Rho mood="running" />
            <h1>Signing you in</h1>
        </main>
    );
}
