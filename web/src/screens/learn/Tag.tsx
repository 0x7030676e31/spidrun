import styles from "./Tag.module.scss";

/** What is left of a chunk whose sections are all done, right above it. */
export function Tag() {
    return (
        <span class={styles.tag} aria-hidden="true">
            <span>All 100</span>
        </span>
    );
}
