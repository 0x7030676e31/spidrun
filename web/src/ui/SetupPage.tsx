import type { JSX } from "solid-js";

import { PadLine } from "../screens/profile/PadLine";
import { BackBar } from "./BackBar";
import { Button } from "./Button";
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
    return (
        <main class={styles.page}>
            <BackBar title={props.title} onBack={props.onBack} />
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
                <PadLine />
            </footer>
        </main>
    );
}
