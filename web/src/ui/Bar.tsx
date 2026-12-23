import styles from "./Bar.module.scss";

/** How far something is, from 0 to 1. The words next to it say the same. */
export function Bar(props: { share: number; tall?: boolean }) {
    return (
        <span class={styles.bar} data-tall={props.tall || undefined} aria-hidden="true">
            <i data-any={props.share > 0 || undefined} style={{ width: `${100 * props.share}%` }} />
        </span>
    );
}
