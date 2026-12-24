import { For, type JSX } from "solid-js";

import { INTROS, type IntroId } from "../../lib/intros";
import {
    AgainIcon,
    BlanksIcon,
    BookIcon,
    EndlessIcon,
    MapIcon,
    NextIcon,
    TargetIcon,
    TickIcon,
    TimerIcon,
} from "../../ui/icons";
import { Tile } from "../../ui/Tile";
import scroll from "../home/Page.module.scss";
import { INTRO_NAMES } from "../intro/slides";
import { PageHead } from "./PageHead";
import rows from "./Rows.module.scss";
import styles from "./Settings.module.scss";

const LOOKS: Record<IntroId, readonly [color: string, icon: () => JSX.Element]> = {
    learn: ["#58cc02", BookIcon],
    pass: ["#58cc02", TickIcon],
    checkpoint: ["#58cc02", MapIcon],
    ranked: ["#ffb000", TimerIcon],
    mercy: ["#ff4b33", TargetIcon],
    free: ["#1cb0f6", EndlessIcon],
    review: ["#1cb0f6", AgainIcon],
    sequence: ["#1cb0f6", BlanksIcon],
};

/** Every kind of run, to have it explained once more. */
export function HowTo(props: { onOpen: (id: IntroId) => void; onBack: () => void }) {
    return (
        <main class={styles.settings}>
            <PageHead title="How it works" onBack={props.onBack} />
            <div class={scroll.page}>
                <div class={rows.rows}>
                    <For each={INTROS}>
                        {(id) => {
                            const [color, Icon] = LOOKS[id];

                            return (
                                <button type="button" onClick={() => props.onOpen(id)}>
                                    <Tile color={color}>
                                        <Icon />
                                    </Tile>
                                    <span class={rows.two}>
                                        <b>{INTRO_NAMES[id]}</b>
                                    </span>
                                    <NextIcon />
                                </button>
                            );
                        }}
                    </For>
                </div>
            </div>
        </main>
    );
}
