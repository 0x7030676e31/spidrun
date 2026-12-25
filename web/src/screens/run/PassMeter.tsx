import { Bars } from "../../ui/Bar";
import styles from "./PassMeter.module.scss";

interface PassMeterProps {
    /** Digits in each section of the chunk. */
    sections: readonly number[];
    typed: number;
    /** On a page that shows how far it went: it fills as that opens, so much later than usual, in ms. */
    opens?: number;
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
        <div class={styles.meter}>
            <Bars
                parts={parts()}
                size={props.opens === undefined ? "thin" : undefined}
                pace={props.opens === undefined ? "quick" : undefined}
                delay={props.opens}
            />
        </div>
    );
}
