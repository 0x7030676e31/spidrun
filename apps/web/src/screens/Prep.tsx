import type { JSX } from "solid-js";

import { Button } from "../ui/Button";
import { BackIcon, HeartIcon, StopIcon, TickIcon } from "../ui/icons";
import { onKey } from "../ui/onKey";
import { Rho } from "../ui/Rho";
import styles from "./Prep.module.scss";

/** Before showing what you know: how it counts, and no surprises once the digits start. */
export function Prep(props: { onStart: () => void; onBack: () => void }) {
    onKey((event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            props.onBack();
        }
    });

    return (
        <main class={styles.page}>
            <header>
                <button type="button" aria-label="Back" onClick={() => props.onBack()}>
                    <BackIcon />
                </button>
                <h1>Show what you know</h1>
            </header>
            <div class={styles.about}>
                <p>
                    <Rho mood="waving" />
                    Type pi from the first digit, as far as you can.
                </p>
                <ul>
                    <Rule icon={<TickIcon />}>Every hundred digits you finish counts as learned.</Rule>
                    <Rule icon={<HeartIcon />}>
                        You have three lives for each hundred. Run out, and your lessons start right there.
                    </Rule>
                    <Rule icon={<StopIcon />}>Stop whenever you've had enough.</Rule>
                </ul>
            </div>
            <footer>
                <Button kind="main" onClick={() => props.onStart()}>
                    Start
                </Button>
            </footer>
        </main>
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
