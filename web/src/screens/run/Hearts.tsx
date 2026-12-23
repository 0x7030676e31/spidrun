import { HeartIcon } from "../../ui/icons";
import styles from "./Hearts.module.scss";

const HEARTS = 3;

export function Hearts(props: { left: number }) {
    return (
        <div class={styles.hearts} role="img" aria-label={`${props.left} of ${HEARTS} lives left`}>
            {Array.from({ length: HEARTS }, (_, i) => (
                <span data-lost={i >= props.left || undefined}>
                    <HeartIcon />
                </span>
            ))}
        </div>
    );
}
