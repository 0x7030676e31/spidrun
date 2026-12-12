import type { JSX } from "solid-js";

import ModeCard from "../components/ModeCard/ModeCard";
import Page from "../components/Page/Page";
import styles from "./Train.module.scss";

export default function Train(): JSX.Element {
    return (
        <Page title="Train" tab>
            <div class={styles.cards}>
                <ModeCard
                    href="/practice"
                    icon="dumbbell"
                    title="Practice"
                    detail="No lives, backspace, hints and a scrambled keypad"
                />
                <ModeCard
                    href="/sequence"
                    icon="shuffle"
                    title="Sequence"
                    detail="See some digits, type the ones that follow"
                />
                <ModeCard
                    href="/review"
                    icon="rotate-ccw"
                    title="Review"
                    detail="Go back over stale chunks or the ones you miss"
                />
            </div>
        </Page>
    );
}
