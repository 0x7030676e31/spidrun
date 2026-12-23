import { BOOSTS, type Booster, DOUBLES, type Doubles, type Boosters as Held } from "@spidrun/core";
import { createSignal, For, Index, Show } from "solid-js";

import type { Reply } from "../../account/account";
import { feedback } from "../../lib/feedback";
import { duration } from "../../lib/format";
import { EASE_OUT, isCalm } from "../../lib/motion";
import { boostMinutes, boostName } from "../../lib/rewardWords";
import { play, settle } from "../../lib/timeline";
import { NextIcon } from "../../ui/icons";
import { BOOST_COLOR, BoostArt } from "../../ui/rewardArt";
import { Unfold } from "../../ui/Unfold";
import rows from "../profile/Rows.module.scss";
import { BoosterSheet } from "./BoosterSheet";
import styles from "./Boosters.module.scss";
import type { Twice } from "./twice";

/** A bar this long is full, like the flask. */
const FULL = 30 * 60_000;
const FILL_MS = 900;

interface BoostersProps {
    boosters: Held;
    onStart: (booster: Booster) => Promise<Reply>;
}

/** What is left of the boosters that are on. */
export function useRunning(boosters: () => Held) {
    /** What a bar shows while a ×2 is on its way to it. */
    const [held, hold] = createSignal<Partial<Record<Doubles, number>>>({});
    const flasks: Partial<Record<Doubles, HTMLElement>> = {};
    const left = (kind: Doubles): number => held()[kind] ?? boosters().left[kind];
    const release = (kind: Doubles): void => {
        hold(({ [kind]: _, ...rest }) => rest);
    };

    return {
        flasks,
        left,
        hold: (kind: Doubles) => hold((all) => ({ ...all, [kind]: boosters().left[kind] })),
        release,

        /** Lets the ×2 fly into its flask, and the time with it. */
        async pour(kind: Doubles, two: Twice | null): Promise<void> {
            const from = left(kind);
            const flask = flasks[kind];

            if (two && flask) {
                await two.flyTo(flask);
                feedback("claim");
                flask.animate(
                    [
                        { transform: "scale(1.35, 1.2)" },
                        { transform: "scale(0.94, 1.05)", offset: 0.5 },
                        { transform: "none" },
                    ],
                    { duration: 360, easing: EASE_OUT },
                );
            } else {
                two?.remove();
            }

            const to = boosters().left[kind];
            play(
                FILL_MS,
                (ms) => hold((all) => ({ ...all, [kind]: from + (to - from) * settle(ms / FILL_MS) })),
                () => release(kind),
            );
        },
    };
}

type RunningOnes = ReturnType<typeof useRunning>;

/** At the top of the page, one line for each kind that is on. */
export function Running(props: { ones: RunningOnes; coming: Doubles | null }) {
    const isOn = (kind: Doubles): boolean => props.ones.left(kind) > 0 || props.coming === kind;

    return (
        <Unfold when={DOUBLES.some(isOn) || null}>
            {() => (
                <section class={styles.running} aria-label="On now">
                    <For each={DOUBLES}>
                        {(kind) => (
                            <Unfold when={isOn(kind) || null}>
                                {() => (
                                    <div class={styles.one} style={{ "--fill": BOOST_COLOR[kind] }}>
                                        <span
                                            ref={(el) => {
                                                props.ones.flasks[kind] = el;
                                            }}
                                        >
                                            <BoostArt boost={`${kind}30`} />
                                        </span>
                                        <div>
                                            <p>
                                                <b>{boostName(`${kind}30`)}</b>
                                                <span>{duration(props.ones.left(kind))} left</span>
                                            </p>
                                            <i class={styles.bar} aria-hidden="true">
                                                <i
                                                    style={{
                                                        width: `${100 * Math.min(1, props.ones.left(kind) / FULL)}%`,
                                                    }}
                                                />
                                            </i>
                                        </div>
                                    </div>
                                )}
                            </Unfold>
                        )}
                    </For>
                </section>
            )}
        </Unfold>
    );
}

/** Those that wait to be started. */
export function BoosterRows(
    props: BoostersProps & { ones: RunningOnes; onComing: (kind: Doubles | null) => void },
) {
    const [looking, setLooking] = createSignal<Booster | null>(null);
    const piles = () =>
        BOOSTS.map((boost) => props.boosters.held.filter((one) => one.boost === boost)).filter(
            (pile) => pile.length > 0,
        );

    return (
        <>
            <Unfold when={piles().length > 0 ? piles() : null}>
                {(shown) => (
                    <section class={styles.held}>
                        <h2>Boosters</h2>
                        <div class={rows.rows}>
                            <Index each={shown()}>
                                {(pile) => <Pile pile={pile()} onOpen={(booster) => setLooking(booster)} />}
                            </Index>
                        </div>
                    </section>
                )}
            </Unfold>
            <BoosterSheet
                booster={looking()}
                left={props.boosters.left}
                onStart={(booster, kind) => {
                    if (!isCalm()) {
                        props.ones.hold(kind);
                    }

                    return props.onStart(booster);
                }}
                onFailed={props.ones.release}
                onDone={(kind, two) => {
                    setLooking(null);
                    props.onComing(kind);
                    void props.ones.pour(kind, two).then(() => props.onComing(null));
                }}
                onClose={() => setLooking(null)}
            />
        </>
    );
}

function Pile(props: { pile: readonly Booster[]; onOpen: (booster: Booster) => void }) {
    return (
        <Show when={props.pile[0]}>
            {(first) => (
                <button type="button" onClick={() => props.onOpen(first())}>
                    <span class={styles.flask}>
                        <BoostArt boost={first().boost} />
                    </span>
                    <span class={rows.two}>
                        <b>{boostName(first().boost)}</b>
                        <small>{boostMinutes(first().boost)} minutes</small>
                    </span>
                    <Show when={props.pile.length > 1}>
                        <em>{props.pile.length} left</em>
                    </Show>
                    <NextIcon />
                </button>
            )}
        </Show>
    );
}
