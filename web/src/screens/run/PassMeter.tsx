import { Index } from "solid-js";

import styles from "./PassMeter.module.scss";

interface PassMeterProps {
    /** Digits in each section of the chunk. */
    sections: readonly number[];
    typed: number;
}

/** How much of the hundred is there, section by section. The header says it in numbers. */
export function PassMeter(props: PassMeterProps) {
    const parts = () => {
        let before = 0;

        return props.sections.map((digits) => {
            const from = before;
            before += digits;

            return { digits, share: Math.max(0, Math.min(1, (props.typed - from) / digits)) };
        });
    };

    return (
        <div class={styles.bar} aria-hidden="true">
            <Index each={parts()}>
                {(part) => (
                    <i style={{ "flex-grow": part().digits }}>
                        <u style={{ transform: `scaleX(${part().share})` }} />
                    </i>
                )}
            </Index>
        </div>
    );
}
