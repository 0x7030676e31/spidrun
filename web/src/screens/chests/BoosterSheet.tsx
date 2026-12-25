import { type Booster, type Doubles, doublesOf } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import type { Reply } from "../../account/account";
import { feedback } from "../../lib/feedback";
import { duration } from "../../lib/format";
import { linger } from "../../lib/linger";
import { isCalm, wait } from "../../lib/motion";
import { boostMinutes, boostName } from "../../lib/rewardWords";
import { Button } from "../../ui/Button";
import { burst } from "../../ui/burst";
import { BOOST_COLOR, BoostArt } from "../../ui/rewardArt";
import { Sheet } from "../../ui/Sheet";
import { Unfold } from "../../ui/Unfold";
import styles from "./Boosters.module.scss";
import { type Twice, twiceFrom } from "./twice";

const FAILED: Record<Exclude<Reply, "done">, string> = {
    gone: "It was started on another device already.",
    away: "No connection, so it wasn't started.",
};

/** What starting one does. */
const HELPS: Record<Doubles, (minutes: number) => string> = {
    xp: (minutes) =>
        `For ${minutes} minutes of runs and lessons. The clock stops in between. Medals don't change.`,
    coin: (minutes) =>
        `Quests you finish in ${minutes} minutes of runs and lessons pay twice the decimals. The clock stops in between. Chests don't change.`,
};

interface BoosterSheetProps {
    booster: Booster | null;
    left: Readonly<Record<Doubles, number>>;
    onStart: (booster: Booster, kind: Doubles) => Promise<Reply>;
    onFailed: (kind: Doubles) => void;
    /** It is on. What came out of the flask still has to get where its time shows. */
    onDone: (kind: Doubles, two: Twice | null) => void;
    onClose: () => void;
}

/** One booster, and the button that starts it. */
export function BoosterSheet(props: BoosterSheetProps) {
    const held = linger(() => props.booster, 170);
    const [isBusy, setBusy] = createSignal(false);

    return (
        <Sheet
            open={props.booster !== null}
            cross={!isBusy()}
            title={nameOf(held.shown())}
            onClose={() => !isBusy() && props.onClose()}
        >
            <Show when={held.shown()} keyed>
                {(booster) => <Inside {...props} booster={booster} isBusy={isBusy()} onBusy={setBusy} />}
            </Show>
        </Sheet>
    );
}

const nameOf = (booster: Booster | null): string => (booster ? boostName(booster.boost) : "");

function Inside(
    props: Omit<BoosterSheetProps, "booster"> & {
        booster: Booster;
        isBusy: boolean;
        onBusy: (isBusy: boolean) => void;
    },
) {
    let art!: HTMLDivElement;
    const { booster } = props;
    const kind = doublesOf(booster.boost);
    const minutes = boostMinutes(booster.boost);
    // As it was when the sheet came up: the time is added before the sheet goes.
    const before = props.left[kind];
    const [trouble, setTrouble] = createSignal<string | null>(null);

    const start = async (): Promise<void> => {
        if (props.isBusy) {
            return;
        }

        props.onBusy(true);
        setTrouble(null);
        const [reply] = await Promise.all([props.onStart(booster, kind), shake(art)]);

        if (reply !== "done") {
            props.onFailed(kind);
            setTrouble(FAILED[reply]);
            props.onBusy(false);
            return;
        }

        const two = await pop(art, BOOST_COLOR[kind]);
        props.onBusy(false);
        props.onDone(kind, two);
    };

    return (
        <div class={styles.booster}>
            <div ref={art} class={styles.art}>
                <BoostArt boost={booster.boost} />
            </div>
            <p>{before > 0 ? `Adds to the ${duration(before)} you have left.` : HELPS[kind](minutes)}</p>
            <Button kind="main" disabled={props.isBusy} onClick={() => void start()}>
                {before > 0 ? `Add ${minutes} minutes` : `Start ${minutes} minutes`}
            </Button>
            <Unfold when={trouble()}>
                {(words) => (
                    <p class={styles.trouble} role="alert">
                        {words()}
                    </p>
                )}
            </Unfold>
        </div>
    );
}

/** The flask shakes harder and harder. */
async function shake(art: Element): Promise<void> {
    const flask = art.firstElementChild;

    if (isCalm() || !flask) {
        return;
    }

    feedback("knock");
    await flask.animate(
        [
            { transform: "none" },
            { transform: "scale(1.05, 0.94)", offset: 0.12 },
            ...[-5, 6, -7, 8, -9, 9].map((angle, i) => ({
                transform: `rotate(${angle}deg) scale(${1 + i * 0.012})`,
                offset: 0.24 + i * 0.12,
            })),
            { transform: "scale(1.12, 0.84)" },
        ],
        { duration: 620, easing: "linear" },
    ).finished;
}

/** The cork goes, the flask kicks back, and what is in it turns into a ×2. */
async function pop(art: Element, color: string): Promise<Twice | null> {
    const flask = art.firstElementChild;

    if (isCalm() || !flask) {
        return null;
    }

    const move = (part: string, frames: Keyframe[], duration: number, easing: string): void => {
        flask.querySelector(`[data-part="${part}"]`)?.animate(frames, { duration, easing, fill: "forwards" });
    };

    feedback("better");
    move(
        "cork",
        [
            { transform: "none", opacity: 1 },
            { transform: "translate(16px, -46px) rotate(150deg)", opacity: 1, offset: 0.4 },
            { transform: "translate(34px, -10px) rotate(330deg)", opacity: 0 },
        ],
        760,
        "cubic-bezier(0.15, 0.6, 0.5, 1)",
    );
    move("juice", [{ transform: "none" }, { transform: "scaleY(0)" }], 560, "cubic-bezier(0.4, 0, 0.7, 1)");
    move(
        "sign",
        [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "translateY(-14px)" },
        ],
        240,
        "ease",
    );
    flask.animate(
        [
            { transform: "scale(1.12, 0.84)" },
            { transform: "scale(0.93, 1.12)", offset: 0.3 },
            { transform: "scale(1.03, 0.98)", offset: 0.65 },
            { transform: "none" },
        ],
        { duration: 480, easing: "ease-out" },
    );
    burst(art, color);
    const two = await twiceFrom(art, color);
    await wait(300);

    return two;
}
