import { createSignal, onCleanup, onMount } from "solid-js";

import { feedback } from "../../lib/feedback";
import { isCalm } from "../../lib/motion";
import { Medal } from "../../ui/Medal";
import { onPageKey } from "../../ui/onKey";
import { Actions } from "./Actions";
import type { ResultProps } from "./endings";
import { Facts } from "./Facts";
import { GATHER_MS, gather, type Spot } from "./gather";
import styles from "./MedalPage.module.scss";

/** After the medal has landed its words come up, and then the button counts. */
const READY = 520;

/** A chunk is learned: its digits come together and become the medal. */
export function MedalPage(props: ResultProps & { text: string; spots: readonly Spot[] }) {
    let layer!: HTMLDivElement;
    const wait = props.spots.length > 0 ? GATHER_MS : 200;
    const [landed, setLanded] = createSignal(isCalm());
    const [ready, setReady] = createSignal(isCalm());

    onMount(() => {
        gather(layer, props.spots);

        const timers = [
            setTimeout(
                () => {
                    setLanded(true);
                    feedback("score");
                },
                isCalm() ? 0 : wait,
            ),
            setTimeout(() => setReady(true), isCalm() ? 0 : wait + READY),
        ];
        onCleanup(() => timers.forEach(clearTimeout));
    });

    onPageKey((event) => {
        if (event.key === "Escape" && ready()) {
            event.preventDefault();
            props.onDone();
        }
    });

    return (
        <main class={styles.page} data-landed={landed() || undefined}>
            <div class={styles.stage}>
                <div class={styles.medal}>
                    <Medal medal="bronze" />
                </div>
                <div ref={layer} class={styles.layer} aria-hidden="true" />
            </div>
            <div class={styles.panel}>
                <h1>Bronze!</h1>
                <p>{props.text}</p>
                <Facts outcome={props.outcome} />
                <Actions {...props} ready={ready()} />
            </div>
        </main>
    );
}
