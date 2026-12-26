import { createEffect, on, onCleanup, onMount, useContext } from "solid-js";

import { Party, Wearing } from "../../ui/Rho";
import { dress } from "../../ui/rhoRig";
import { costumeOf } from "../../ui/wearArt";
import { JourneyMap, type Seen } from "./journeyMap";
import type { Trip } from "./lands";
import styles from "./RoadMap.module.scss";

interface RoadMapProps {
    trip: Trip;
    /** How many digits the best ranked run got to. */
    best: number;
    /** The best run before, for Rho to go on from. Without one he is where he is. */
    before?: number;
    /** How far a run got that fell short of the best one, for him to run again. */
    run?: number;
    /** Every time that changes, also while he walks. */
    onSeen: (seen: Seen) => void;
    /** He has got there, or to the start of another road. */
    onThere?: () => void;
    /** He is on his way to another road. */
    onLeave?: () => void;
    /** Hands over what makes him hurry. */
    onSetOff?: (hurry: () => void) => void;
}

/** The land on the way to the goal, and Rho on its road. What it shows is also said in words next to it. */
export function RoadMap(props: RoadMapProps) {
    let stage!: HTMLDivElement;
    let canvas!: HTMLCanvasElement;
    const wearing = useContext(Wearing);
    const party = useContext(Party);
    const { trip, before, run } = props;

    onMount(() => {
        const map = new JourneyMap(canvas, trip, before ?? props.best);
        map.onSeen = (seen) => props.onSeen(seen);

        const watcher = new ResizeObserver(() => map.resize(stage.clientWidth, stage.clientHeight));
        map.resize(stage.clientWidth, stage.clientHeight);
        watcher.observe(stage);
        map.start();
        props.onSetOff?.(() => map.hurry());

        // The numbers on the map are drawn, so they don't change by themselves once the font is there.
        void document.fonts
            .load("900 15px Nunito")
            .then(() => map.resize(stage.clientWidth, stage.clientHeight));

        createEffect(() => {
            void dress({ ...costumeOf(wearing()), ...party() }).then((dressed) => map.dress(dressed));
        });

        if (before !== undefined) {
            void (run === undefined ? map.walk(props.best) : map.again(run)).then(
                (isThere) => isThere && props.onThere?.(),
            );
        }

        createEffect(
            on(
                () => [props.trip, props.best] as const,
                ([next, best], earlier) => {
                    const isSame = next === earlier?.[0];

                    if (!isSame) {
                        props.onLeave?.();
                    }

                    void (isSame ? map.walk(best) : map.goTo(next, best)).then(
                        (isThere) => isThere && props.onThere?.(),
                    );
                },
                { defer: true },
            ),
        );

        onCleanup(() => {
            watcher.disconnect();
            map.stop();
        });
    });

    return (
        <div ref={stage} class={styles.stage} aria-hidden="true">
            <canvas ref={canvas} />
        </div>
    );
}
