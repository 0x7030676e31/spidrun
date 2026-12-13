import {
    type Accessor,
    createContext,
    createSignal,
    type JSX,
    onCleanup,
    onMount,
    useContext,
} from "solid-js";

import type { Feedback } from "../../lib/feedback";
import styles from "./Reveal.module.scss";

/** The whole reveal, from the first count to the last part appearing. */
export const REVEAL_MS = 2000;
/** When the first part starts, after the count has had a head start. */
export const REVEAL_START_MS = 700;
/** How long each part takes to appear. */
export const REVEAL_PART_MS = 320;
const MAX_STEP_MS = 180;

/** One step of a staged reveal. */
export interface RevealStage {
    /** How long the stage plays before the next one starts. */
    ms: number;
    /** Ticks spread evenly over the stage; across the reveal each one is a step higher. */
    ticks?: number;
    /** Sounds the stage's outcome once it has played out; a skipped reveal plays none. */
    onEnd?(): void;
}

const RevealContext = createContext<Accessor<boolean>>(() => false);
const StageContext = createContext<Accessor<number>>(() => Number.POSITIVE_INFINITY);

/** True while the reveal around this component is still playing. */
export function useRevealing(): Accessor<boolean> {
    return useContext(RevealContext);
}

// Without matchMedia there's no way to ask about reduced motion, so the end state shows at once.
function motionAllowed(): boolean {
    return (
        typeof window.matchMedia === "function" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

interface RevealProps {
    class?: string;
    /** Marks a passed attempt, for styling. */
    passed?: boolean;
    /** Plays these in order, showing each `Stage` as its turn comes; without them the `[data-reveal]` parts fade in. */
    stages?: RevealStage[];
    feedback?: Feedback;
    children: JSX.Element;
}

/** The latest stage that has started; past the last one once the reveal is over. */
export function useStage(): Accessor<number> {
    return useContext(StageContext);
}

/** A part of a staged reveal that appears when stage `at` starts. */
export function Stage(p: { at: number; class?: string; children: JSX.Element }): JSX.Element {
    const current = useContext(StageContext);

    return (
        <div
            class={`${styles.stage} ${p.class ?? ""}`}
            data-stage={p.at}
            data-shown={current() >= p.at ? "" : undefined}
        >
            {p.children}
        </div>
    );
}

/**
 * Plays a results screen in, either as timed stages with sounds or as marked parts fading in.
 * While it plays, a tap anywhere only skips to the end.
 */
export default function Reveal(p: RevealProps): JSX.Element {
    const [revealing, setRevealing] = createSignal(motionAllowed());
    const [stage, setStage] = createSignal(0);
    const timers: number[] = [];
    let root: HTMLDivElement | undefined;

    const at = (ms: number, fn: () => void): void => {
        if (ms === 0) {
            fn();
        } else {
            timers.push(window.setTimeout(fn, ms));
        }
    };

    const finish = (): void => {
        for (const timer of timers) {
            window.clearTimeout(timer);
        }

        setRevealing(false);
    };

    // A tap that began before the results appeared (the one that ended the run) is not a skip.
    let pressedSinceMount = false;

    const press = (): void => {
        pressedSinceMount = true;
    };

    // Any tap on the page while the reveal plays only skips it; keyboard clicks have no detail.
    const skip = (event: MouseEvent): void => {
        if (!revealing()) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        if (event.detail === 0 || pressedSinceMount) {
            finish();
        }
    };

    const playStages = (stages: RevealStage[]): void => {
        let start = 0;
        let step = 0;

        stages.forEach((s, i) => {
            const ticks = s.ticks ?? 0;

            at(start, () => setStage(i));

            for (let k = 0; k < ticks; k++) {
                at(start + Math.round((k * s.ms) / ticks), () => p.feedback?.tick(step++));
            }

            start += s.ms;

            const onEnd = s.onEnd;

            if (onEnd !== undefined) {
                at(start, onEnd);
            }
        });

        at(start, () => setRevealing(false));
    };

    const playParts = (): void => {
        const parts = root?.querySelectorAll<HTMLElement>("[data-reveal]") ?? [];
        const gaps = Math.max(1, parts.length - 1);
        const step = Math.min(MAX_STEP_MS, (REVEAL_MS - REVEAL_START_MS - REVEAL_PART_MS) / gaps);

        parts.forEach((part, i) => {
            part.style.setProperty("--i", String(i));
        });
        root?.style.setProperty("--step", `${step}ms`);
        at(REVEAL_MS, () => setRevealing(false));
    };

    onMount(() => {
        if (!revealing()) {
            return;
        }

        document.addEventListener("pointerdown", press, { capture: true });
        document.addEventListener("click", skip, { capture: true });

        if (p.stages === undefined) {
            playParts();
        } else {
            playStages(p.stages);
        }

        onCleanup(() => {
            finish();
            document.removeEventListener("pointerdown", press, { capture: true });
            document.removeEventListener("click", skip, { capture: true });
        });
    });

    const shownUpTo = (): number => (revealing() ? stage() : Number.POSITIVE_INFINITY);

    return (
        <RevealContext.Provider value={revealing}>
            <StageContext.Provider value={shownUpTo}>
                <div
                    ref={root}
                    class={`${styles.reveal} ${p.class ?? ""}`}
                    data-revealing={revealing() ? "" : undefined}
                    data-passed={p.passed === true ? "" : undefined}
                >
                    {p.children}
                </div>
            </StageContext.Provider>
        </RevealContext.Provider>
    );
}
