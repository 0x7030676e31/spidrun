import type { JSX } from "solid-js";

import { Button } from "./Button";
import { BackIcon } from "./icons";
import { onKey } from "./onKey";
import { Rho } from "./Rho";
import type { RhoMood } from "./rhoArt";
import styles from "./SetupPage.module.scss";

interface SetupPageProps {
    title: string;
    mood: RhoMood;
    /** What Rho says about it. */
    text: string;
    /** What there is to choose or know. */
    children: JSX.Element;
    onStart: () => void;
    onBack: () => void;
}

/** What comes before typing starts: a way back, what it is about and one button at the foot. */
export function SetupPage(props: SetupPageProps) {
    onKey((event) => {
        if (event.key === "Escape" && !document.querySelector("dialog[open]")) {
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
                <h1>{props.title}</h1>
            </header>
            <div>
                <p class={styles.say}>
                    <Rho mood={props.mood} />
                    {props.text}
                </p>
                {props.children}
            </div>
            <footer>
                <Button kind="main" onClick={() => props.onStart()}>
                    Start
                </Button>
            </footer>
        </main>
    );
}
