import {
    type Accessor,
    createContext,
    createSignal,
    type JSX,
    onCleanup,
    onMount,
    useContext,
} from "solid-js";

import styles from "./Reveal.module.scss";

/** One step of a staged reveal. */
export interface RevealStage {
    /** How long the stage plays; the next one starts after a short rest. */
    ms: number;
    /** Sounds the stage's outcome once it has played out; a skipped reveal plays none. */
    onEnd?(): void;
}

/** The pause between one stage ending and the next starting, so each lands on its own. */
export const STAGE_REST_MS = 250;

const SkipContext = createContext<Accessor<boolean>>(() => false);
export function useSkipped(): Accessor<boolean> {
    return useContext(SkipContext);
}
const RevealContext = createContext<Accessor<boolean>>(() => false);
const StageContext = createContext<Accessor<number>>(() => Number.POSITIVE_INFINITY);

/** True while the reveal around this component is still playing. */
export function useRevealing(): Accessor<boolean> {
    return useContext(RevealContext);
}

// Without matchMedia there's no way to ask about reduced motion, so the end state shows at once.
export function motionAllowed(): boolean {
    return (
        typeof window.matchMedia === "function" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

interface RevealProps {
    class?: string;
    /** Marks a passed attempt, for styling. */
    passed?: boolean;
    /** Plays these in order, showing each `Stage` as its turn comes. */
    stages: RevealStage[];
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
            data-played={current() >= p.at ? "" : undefined}
        >
            {p.children}
        </div>
    );
}

/**
 * Plays a results screen in as timed stages with sounds.
 * While it plays, a tap anywhere only skips to the end.
 */
export default function Reveal(p: RevealProps): JSX.Element {
    const [skipped, setSkipped] = createSignal(false);
    const [revealing, setRevealing] = createSignal(motionAllowed());
    const [stage, setStage] = createSignal(0);
    const timers: number[] = [];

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
            setSkipped(true);
            finish();
        }
    };

    const playStages = (stages: RevealStage[]): void => {
        let start = 0;

        stages.forEach((s, i) => {
            if (i > 0) {
                start += STAGE_REST_MS;
            }

            at(start, () => setStage(i));
            start += s.ms;

            const onEnd = s.onEnd;

            if (onEnd !== undefined) {
                at(start, onEnd);
            }
        });

        at(start, () => setRevealing(false));
    };

    onMount(() => {
        if (!revealing()) {
            return;
        }

        document.addEventListener("pointerdown", press, { capture: true });
        document.addEventListener("click", skip, { capture: true });

        playStages(p.stages);

        onCleanup(() => {
            finish();
            document.removeEventListener("pointerdown", press, { capture: true });
            document.removeEventListener("click", skip, { capture: true });
        });
    });

    const shownUpTo = (): number => (revealing() ? stage() : Number.POSITIVE_INFINITY);

    return (
        <SkipContext.Provider value={skipped}>
            <RevealContext.Provider value={revealing}>
                <StageContext.Provider value={shownUpTo}>
                    <div
                        class={p.class}
                        data-revealing={revealing() ? "" : undefined}
                        data-passed={p.passed === true ? "" : undefined}
                    >
                        {p.children}
                    </div>
                </StageContext.Provider>
            </RevealContext.Provider>
        </SkipContext.Provider>
    );
}
