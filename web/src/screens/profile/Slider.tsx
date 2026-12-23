import styles from "./Slider.module.scss";

interface SliderProps {
    name: string;
    /** In percent. */
    value: number;
    onChange: (value: number) => void;
    /** Let go of, or moved by a key. */
    onSettle: () => void;
}

export function Slider(props: SliderProps) {
    return (
        <label class={styles.slider}>
            <span>
                <b>{props.name}</b>
                <output>{props.value > 0 ? `${props.value}%` : "Off"}</output>
            </span>
            <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={props.value}
                aria-valuetext={props.value > 0 ? `${props.value}%` : "Off"}
                style={{ "--at": `${props.value}%` }}
                onInput={(event) => props.onChange(event.currentTarget.valueAsNumber)}
                onChange={() => props.onSettle()}
            />
        </label>
    );
}
