import styles from "./Flag.module.scss";

/** Stands at the player's own goal. It is planted anew every time this is made. */
export function Flag() {
    return (
        <svg class={styles.flag} viewBox="0 0 34 46" aria-hidden="true">
            <path d="M7 4v39" stroke="#b9c6cd" stroke-width="4" stroke-linecap="round" />
            <path d="M9 5c7-4 12 4 22 0-3 5-3 9 0 14-10 4-15-4-22 0z" fill="#ff5a6e" />
            <path d="M9 14c7-4 12 4 20 1 .4 1.5 1 2.8 2 4-10 4-15-4-22 0z" fill="#cf3349" />
        </svg>
    );
}
