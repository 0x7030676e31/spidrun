import type { JSX } from "solid-js";

import { HeartIcon, StopIcon, TickIcon } from "../ui/icons";
import { SetupPage } from "../ui/SetupPage";
import styles from "./Prep.module.scss";

/** Before showing what you know: how it counts, and no surprises once the digits start. */
export function Prep(props: { onStart: () => void; onBack: () => void }) {
    return (
        <SetupPage
            {...props}
            title="Show what you know"
            mood="waving"
            text="Type pi from the first digit, as far as you can."
        >
            <ul class={styles.rules}>
                <Rule icon={<TickIcon />}>Every hundred digits you finish counts as learned.</Rule>
                <Rule icon={<HeartIcon />}>
                    You have three lives for each hundred. Run out, and your lessons start with that hundred.
                </Rule>
                <Rule icon={<StopIcon />}>Had enough? Stop with the X at the top.</Rule>
            </ul>
        </SetupPage>
    );
}

function Rule(props: { icon: JSX.Element; children: JSX.Element }) {
    return (
        <li>
            <span aria-hidden="true">{props.icon}</span>
            <p>{props.children}</p>
        </li>
    );
}
