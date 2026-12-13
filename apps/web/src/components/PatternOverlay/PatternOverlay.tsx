import { createSignal, For, type JSX, onCleanup, onMount } from "solid-js";

import styles from "./PatternOverlay.module.scss";

const POINT_RADIUS = 14;
/** How much wider each return to a key draws its ring. */
const REPEAT_RING = 7;

interface PatternOverlayProps {
    /** The digits of the piece, in order. */
    digits: string;
    /** Position of the first digit, for reference. */
    from: number;
    /** How many keys are lit so far. */
    lit: number;
    /** How many of the digits are already typed; their points and lines fade. */
    typed: number;
}

interface Point {
    x: number;
    y: number;
}

/**
 * Lights a run of digits on the keypad it sits over, key by key, joining each lit key to the one before.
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

    /** `repeat` counts the earlier visits to the same key. */
    const points = (): (Point & { digit: string; index: number; repeat: number })[] => {
        const visits = new Map<string, number>();

        return [...p.digits].slice(0, Math.max(0, p.lit)).map((digit, index) => {
            const repeat = visits.get(digit) ?? 0;

            visits.set(digit, repeat + 1);

            return { digit, index, repeat, ...(centres().get(digit) ?? { x: 0, y: 0 }) };
        });
    };

    return (
        <svg ref={svg} class={styles.overlay} data-lesson-overlay data-from={p.from} aria-hidden="true">
            <For each={points().slice(1)}>
                {(point, i) => {
                    const start = (): Point => points()[i()] ?? point;

                    return (
                        <line
                            class={styles.line}
                            data-typed={point.index < p.typed ? "" : undefined}
                            x1={start().x}
                            y1={start().y}
                            x2={point.x}
                            y2={point.y}
                        />
                    );
                }}
            </For>
            <For each={points()}>
                {(point) => (
                    <circle
                        class={styles.point}
                        data-lit
                        data-current={point.index === p.lit - 1 && p.lit < p.digits.length ? "" : undefined}
                        data-typed={point.index < p.typed ? "" : undefined}
                        cx={point.x}
                        cy={point.y}
                        data-repeat={point.repeat > 0 ? String(point.repeat) : undefined}
                        r={POINT_RADIUS + point.repeat * REPEAT_RING}
                    />
                )}
            </For>
        </svg>
    );
}
