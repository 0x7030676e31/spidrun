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

/** The whole reveal, from the first count to the last part appearing. */
export const REVEAL_MS = 2000;
/** When the first part starts, after the count has had a head start. */
export const REVEAL_START_MS = 700;
/** How long each part takes to appear. */
export const REVEAL_PART_MS = 320;
const MAX_STEP_MS = 180;

const RevealContext = createContext<Accessor<boolean>>(() => false);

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
    children: JSX.Element;
}

/**
 * Plays a results screen in: the marked `[data-reveal]` parts appear one after another.
 * While it plays, a tap anywhere only skips to the end.
 */
export default function Reveal(p: RevealProps): JSX.Element {
    const [revealing, setRevealing] = createSignal(motionAllowed());
    let root: HTMLDivElement | undefined;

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
            setRevealing(false);
        }
    };

    onMount(() => {
        const parts = root?.querySelectorAll<HTMLElement>("[data-reveal]") ?? [];
        const gaps = Math.max(1, parts.length - 1);
        const step = Math.min(MAX_STEP_MS, (REVEAL_MS - REVEAL_START_MS - REVEAL_PART_MS) / gaps);

        parts.forEach((part, i) => {
            part.style.setProperty("--i", String(i));
        });
        root?.style.setProperty("--step", `${step}ms`);
        document.addEventListener("pointerdown", press, { capture: true });
        document.addEventListener("click", skip, { capture: true });

        const timer = window.setTimeout(() => setRevealing(false), REVEAL_MS);

        onCleanup(() => {
            window.clearTimeout(timer);
            document.removeEventListener("pointerdown", press, { capture: true });
            document.removeEventListener("click", skip, { capture: true });
        });
    });

    return (
        <RevealContext.Provider value={revealing}>
            <div
                ref={root}
                class={`${styles.reveal} ${p.class ?? ""}`}
                data-revealing={revealing() ? "" : undefined}
                data-passed={p.passed === true ? "" : undefined}
            >
                {p.children}
            </div>
        </RevealContext.Provider>
    );
}
