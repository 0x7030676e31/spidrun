import { type JSX, Show } from "solid-js";

import { hasSidebar } from "../lib/screen";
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

/** What comes before typing starts: a way back, what it is about and one button at the foot, or beside it all in a large window. */
export function SetupPage(props: SetupPageProps) {
    const say = () => (
        <p class={styles.say}>
            <Rho mood={props.mood} />
            {props.text}
        </p>
    );

    return (
        <main class={styles.page}>
            <BackBar title={props.title} onBack={props.onBack} />
            <div>
                <Show when={!hasSidebar()}>{say()}</Show>
                {props.children}
            </div>
            <footer>
                <Show when={hasSidebar()}>{say()}</Show>
                <Button kind="main" onClick={() => props.onStart()}>
                    Start
                </Button>
                <PadLine />
            </footer>
        </main>
    );
}
