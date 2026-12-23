import { createEffect, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";

import { ORDERS, PAD, type Pad } from "../../lib/keypadPath";
import { isCalm } from "../../lib/motion";
import { padLook } from "../../lib/settings";
import { Guide, type GuideProps, useWalk } from "./Guide";
import styles from "./Keypad.module.scss";

interface KeypadProps {
    /** The key held on a real keyboard, drawn as pressed here too. */
    down: number | null;
    onDigit: (digit: number) => void;
    /** Shows the way through a group on the keys. */
    guide?: GuideProps | null;
    /** The wrong key just pressed. */
    wrong?: number | null;
}

export function Keypad(props: KeypadProps) {
    let keys!: HTMLDivElement;
    const [wide, setWide] = createSignal<number>(PAD.width);
    const pad = (): Pad => {
        const look = padLook();
        const width = look.keys === "wide" ? wide() : PAD.width;

        return {
            width,
            height: PAD.height,
            pitch: (width + PAD.pitch - PAD.key) / 3,
            order: ORDERS[look.order],
            zero: look.zero,
        };
    };
    const guide = () => props.guide ?? null;
    const at = useWalk(guide);
    const isWhole = () => Boolean(guide()?.whole) && at() === 0;
    const next = () => guide()?.digits.charAt(at()) || null;
    const isOnWay = (digit: number) => isWhole() && Boolean(guide()?.digits.includes(String(digit)));

    onMount(() => {
        // Wide keys are as wide as the screen makes them, and what is drawn on them has to know.
        const measure = (): void => {
            const key = keys.querySelector("button")?.offsetHeight ?? 0;

            if (key > 0) {
                setWide((keys.clientWidth * PAD.keyHeight) / key);
            }
        };
        const watcher = new ResizeObserver(measure);
        watcher.observe(keys);
        createEffect(on(padLook, measure));
        onCleanup(() => watcher.disconnect());
    });

    createEffect(
        on(
            () => props.wrong,
            (wrong) => {
                if (typeof wrong === "number" && guide() && !isCalm()) {
                    keys.querySelector("svg")?.animate(
                        [0, -7, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
                        { duration: 220 },
                    );
                }
            },
        ),
    );

    return (
        <div
            ref={keys}
            class={styles.keys}
            data-guided={guide() ? "" : undefined}
            data-size={padLook().size}
            data-keys={padLook().keys}
            data-place={padLook().place}
            data-zero={padLook().zero}
        >
            <For each={[...ORDERS[padLook().order], "0"].map(Number)}>
                {(digit) => (
                    <button
                        type="button"
                        data-digit={digit}
                        data-down={props.down === digit || undefined}
                        data-next={next() === String(digit) || undefined}
                        data-way={isOnWay(digit) || undefined}
                        // At the touch, not at the lift: fast typing overlaps keys.
                        onPointerDown={(event) => {
                            if (event.button === 0) {
                                event.preventDefault();
                                props.onDigit(digit);
                            }
                        }}
                        // A screen reader or Enter clicks without a pointer, which counts no taps.
                        onClick={(event) => event.detail === 0 && props.onDigit(digit)}
                        onContextMenu={(event) => event.preventDefault()}
                    >
                        {digit}
                    </button>
                )}
            </For>
            <Show when={guide()?.digits} keyed>
                {(digits) => <Guide digits={digits} at={at()} whole={isWhole()} pad={pad()} />}
            </Show>
        </div>
    );
}
