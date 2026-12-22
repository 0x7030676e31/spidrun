import styles from "./Switch.module.scss";

interface SwitchProps {
    name: string;
    on: boolean;
    onChange: (on: boolean) => void;
}

/** A row that is on or off. */
export function Switch(props: SwitchProps) {
    return (
        <button
            type="button"
            role="switch"
            class={styles.switch}
            aria-checked={props.on}
            onClick={() => props.onChange(!props.on)}
        >
            <b>{props.name}</b>
            <i aria-hidden="true" />
        </button>
    );
}
