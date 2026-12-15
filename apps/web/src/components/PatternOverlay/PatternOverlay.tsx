import { createSignal, For, type JSX, onCleanup, onMount } from "solid-js";

import styles from "./PatternOverlay.module.scss";

const POINT_RADIUS = 14;
/** A key used again inside the window gets one ring this wide, however many times it comes back. */
const REPEAT_RADIUS = 21;
/** Keys lit while the pattern plays: the newest and the ones just before it. */
const TRAIL = 4;
/** Keys shown ahead of the cursor while typing. */
const AHEAD = 3;

interface PatternOverlayProps {
    /** The digits of the piece, in order. */
    breaks?: readonly number[];
    digits: string;
    /** Position of the first digit, for reference. */
    from: number;
    /** How many keys the pattern has lit so far; the whole piece once it has played. */
    lit: number;
    /** How many of the digits are already typed; their points and lines fade. */
    typed: number;
}

interface Point {
    x: number;
    y: number;
}

/**
 * Plays a run of digits on the keypad it sits over, key by key, as a short trail; then, while it's typed, shows the
 * next few keys. Each new line draws itself and each new key pops in.
 * Key centres are measured from the keypad's own buttons, so the lines land on the keys at any size.
 */
export default function PatternOverlay(p: PatternOverlayProps): JSX.Element {
    let svg: SVGSVGElement | undefined;
    const [centres, setCentres] = createSignal(new Map<string, Point>());

    const measure = (): void => {
        const keypad = svg?.parentElement?.parentElement;
        const box = svg?.getBoundingClientRect();

        if (keypad === undefined || keypad === null || box === undefined) {
            return;
        }

        const found = new Map<string, Point>();

        for (const key of keypad.querySelectorAll<HTMLButtonElement>("button[aria-label]")) {
            const rect = key.getBoundingClientRect();
            const label = key.getAttribute("aria-label") ?? "";

            found.set(label, {
                x: rect.left - box.left + rect.width / 2,
                y: rect.top - box.top + rect.height / 2,
            });
        }

        setCentres(found);
    };

    onMount(() => {
        measure();

        if (typeof ResizeObserver === "function" && svg !== undefined) {
            const observer = new ResizeObserver(measure);
            observer.observe(svg);
            onCleanup(() => observer.disconnect());
        }
    });

    const centre = (index: number): Point => centres().get(p.digits[index] ?? "") ?? { x: 0, y: 0 };

    /**
     * The keys on show, oldest first. While the pattern plays, a trail behind the newest lit key; once it has all
     * played, the key just typed and the next few. Never the whole path, which would bury a long piece.
     */
    const shown = (): { from: number; to: number } => {
        const last = p.digits.length - 1;

        if (p.lit <= last) {
            return { from: Math.max(0, p.lit - TRAIL), to: p.lit - 1 };
        }

        return { from: Math.max(0, p.typed - 1), to: Math.min(last, p.typed + AHEAD - 1) };
    };

    // One index before the window stays mounted while it fades out, so keys leave smoothly instead of vanishing.
    const indices = (): number[] => {
        const { from, to } = shown();
        const first = Math.max(0, from - 1);

        return Array.from({ length: Math.max(0, to - first + 1) }, (_, i) => first + i);
    };

    const fading = (index: number): boolean => index < shown().from;

    const startsGroup = (index: number) => p.breaks?.includes(p.from + index - 1) === true;
    const repeat = (index: number): boolean => {
        const key = p.digits[index];

        for (let i = index - 1; i >= shown().from; i--) {
            if (startsGroup(i + 1)) break;
            if (p.digits[i] === key) {
                return true;
            }
        }

        return false;
    };

    const current = (index: number): boolean =>
        p.lit <= p.digits.length - 1 ? index === p.lit - 1 : index === p.typed;

    return (
        <svg ref={svg} class={styles.overlay} data-lesson-overlay data-from={p.from} aria-hidden="true">
            <For
                each={indices()
                    .slice(1)
                    .filter((index) => !startsGroup(index))}
            >
                {(index) => (
                    <line
                        class={styles.line}
                        pathLength="1"
                        data-fading={fading(index - 1) ? "" : undefined}
                        data-typed={index <= p.typed - 1 ? "" : undefined}
                        x1={centre(index - 1).x}
                        y1={centre(index - 1).y}
                        x2={centre(index).x}
                        y2={centre(index).y}
                    />
                )}
            </For>
            <For each={indices()}>
                {(index) => (
                    <circle
                        class={styles.point}
                        data-index={index}
                        data-lit={fading(index) ? undefined : ""}
                        data-fading={fading(index) ? "" : undefined}
                        data-current={!fading(index) && current(index) ? "" : undefined}
                        data-typed={index < p.typed ? "" : undefined}
                        data-repeat={repeat(index) ? "" : undefined}
                        cx={centre(index).x}
                        cy={centre(index).y}
                        r={repeat(index) ? REPEAT_RADIUS : POINT_RADIUS}
                    />
                )}
            </For>
        </svg>
    );
}
