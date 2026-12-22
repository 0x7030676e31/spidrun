import type { Overview } from "@spidrun/core";
import { Show } from "solid-js";

import { count } from "../../lib/format";
import { Button } from "../../ui/Button";
import { Rho } from "../../ui/Rho";
import type { Place } from "./Home";
import scroll from "./Page.module.scss";
import { Practice } from "./Practice";
import styles from "./Ranked.module.scss";

export function Ranked(props: { overview: Overview; onOpen: (place: Place) => void }) {
    const today = () => props.overview.today;
    const left = () => Math.max(0, today().goal - today().best);

    return (
        <main class={scroll.page}>
            <section class={styles.goal}>
                <Rho mood="running" />
                <Show
                    when={props.overview.best.ranked > 0}
                    fallback={
                        <div>
                            <h1>How far can you get?</h1>
                            <p>Type pi from the first digit. Nothing to lose.</p>
                        </div>
                    }
                >
                    <div>
                        <h1>
                            {today().done
                                ? `${count(today().goal)} reached`
                                : `Reach ${count(today().goal)} today`}
                        </h1>
                        <div class={styles.track}>
                            <i style={{ width: `${Math.min(100, (100 * today().best) / today().goal)}%` }} />
                        </div>
                        <p>
                            <span>
                                <b data-stat="today">{count(today().best)}</b> best today
                            </span>
                            <Show when={left() > 0}>
                                <span>{count(left())} to go</span>
                            </Show>
                        </p>
                    </div>
                </Show>
            </section>
            <Button kind="main" onClick={() => props.onOpen("room")}>
                Start a run
            </Button>
            <Show when={!props.overview.fresh}>
                <Practice overview={props.overview} onOpen={props.onOpen} />
            </Show>
        </main>
    );
}
