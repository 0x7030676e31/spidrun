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

    const skip = (event: Event): void => {
        if (!revealing()) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        setRevealing(false);
    };

    onMount(() => {
        root?.querySelectorAll<HTMLElement>("[data-reveal]").forEach((part, i) => {
            part.style.setProperty("--i", String(i));
        });
        root?.addEventListener("click", skip, { capture: true });

        const timer = window.setTimeout(() => setRevealing(false), REVEAL_MS);

        onCleanup(() => {
            window.clearTimeout(timer);
            root?.removeEventListener("click", skip, { capture: true });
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
