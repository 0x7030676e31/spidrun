import type { JSX } from "solid-js";

import { BackBar } from "../../ui/BackBar";
import styles from "./PageHead.module.scss";

/** The top of a page that was opened from the profile. It stays while the page under it scrolls. */
export function PageHead(props: {
    title: string;
    onBack: () => void;
    /** A button at the right. */
    button?: JSX.Element;
    children?: JSX.Element;
}) {
    return (
        <div class={styles.head}>
            <BackBar title={props.title} onBack={props.onBack}>
                {props.button}
            </BackBar>
            {props.children}
        </div>
    );
}
