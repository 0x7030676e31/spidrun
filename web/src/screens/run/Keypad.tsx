import {
    createEffect,
    createMemo,
    createSignal,
    For,
    on,
    onCleanup,
    onMount,
    Show,
    useContext,
} from "solid-js";

import { ORDERS, PAD, type Pad } from "../../lib/keypadPath";
import { linger } from "../../lib/linger";
import { isCalm } from "../../lib/motion";
import { padLook } from "../../lib/settings";
import { DeleteIcon, KeyTickIcon } from "../../ui/icons";
import { Wearing } from "../../ui/Rho";
import { keyColors, oneKey } from "../../ui/shop/keyLooks";
import { Guide, type GuideProps, useWalk } from "./Guide";
import styles from "./Keypad.module.scss";
import type { Tool } from "./typing";

const TOOL_NAMES: Record<Tool, string> = { back: "Delete", check: "Check" };
const SPOTS = ["left", "middle", "right"] as const;

interface KeypadProps {
    /** The key held on a real keyboard, drawn as pressed here too. */
    down: number | Tool | null;
    onDigit: (digit: number) => void;
    /** Adds Delete and Check beside the zero, for Runway. */
    onTool?: (tool: Tool) => void;
    /** Delete and Check have nothing to do for now. */
    idle?: boolean;
    /** Shows the way through a group on the keys. */
    guide?: GuideProps | null;
    /** The wrong key just pressed. */
    wrong?: number | null;
}

export function Keypad(props: KeypadProps) {
    let keys!: HTMLDivElement;
    const wearing = useContext(Wearing);
    const [wide, setWide] = createSignal<number>(PAD.width);
    const zero = () => (props.onTool && padLook().zero === "wide" ? "middle" : padLook().zero);
    /** The keys from the top left. */
    const layout = createMemo((): (number | Tool)[] => {
        const digits = [...ORDERS[padLook().order]].map(Number);

        if (!props.onTool) {
            return [...digits, 0];
        }

        const tools: Tool[] = padLook().check === "left" ? ["check", "back"] : ["back", "check"];

        return [...digits, ...SPOTS.map((spot) => (spot === zero() ? 0 : (tools.shift() ?? "back")))];
    });
    const pressKey = (key: number | Tool): void => {
        if (typeof key === "number") {
            props.onDigit(key);
        } else {
            props.onTool?.(key);
        }
    };
    const pad = (): Pad => {
        const look = padLook();
        const width = look.keys === "wide" ? wide() : PAD.width;

        return {
            width,
            height: PAD.height,
            pitch: (width + PAD.pitch - PAD.key) / 3,
            order: ORDERS[look.order],
            zero: zero(),
        };
    };
    const { at, walking } = useWalk(() => props.guide ?? null);
    /** A walk through digits that are all typed already leads nowhere once it's over. */
    const guide = () => {
        const given = props.guide ?? null;

        return given?.walks && !walking() && given.at >= given.digits.length ? null : given;
    };
    const way = linger(() => guide()?.digits ?? null, 180);
    /** Once there is nothing to lead to, the marker fades out where it is. After the last digit it is done. */
    const lead = createMemo(
        (before: { at: number; of: number }) => {
            const digits = guide()?.digits;

            if (digits !== undefined) {
                return { at: at(), of: digits.length };
            }

            return before.at === before.of - 1 ? { ...before, at: before.of } : before;
        },
        { at: 0, of: 0 },
    );
    const isWhole = () => Boolean(guide()?.whole) && at() === 0;
    const next = () => guide()?.digits.charAt(at()) || null;
    const isOnWay = (digit: number | Tool) => isWhole() && Boolean(guide()?.digits.includes(String(digit)));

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
                    keys.querySelector(":scope > svg")?.animate(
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
            style={keyColors(wearing().keys)}
            data-shape={wearing().shape ?? undefined}
            data-guided={guide() ? "" : undefined}
            data-size={padLook().size}
            data-keys={padLook().keys}
            data-place={padLook().place}
            data-zero={props.onTool ? "row" : zero()}
        >
            <For each={layout()}>
                {(key, i) => (
                    <button
                        type="button"
                        style={oneKey(wearing().keys, Math.min(i(), 9))}
                        data-digit={typeof key === "number" ? key : undefined}
                        data-tool={typeof key === "string" ? key : undefined}
                        data-idle={(typeof key === "string" && props.idle) || undefined}
                        aria-label={typeof key === "string" ? TOOL_NAMES[key] : undefined}
                        data-down={props.down === key || undefined}
                        data-next={next() === String(key) || undefined}
                        data-way={isOnWay(key) || undefined}
                        // At the touch, not at the lift: fast typing overlaps keys.
                        onPointerDown={(event) => {
                            if (event.button === 0) {
                                event.preventDefault();
                                pressKey(key);
                            }
                        }}
                        // A screen reader or Enter clicks without a pointer, which counts no taps.
                        onClick={(event) => event.detail === 0 && pressKey(key)}
                        onContextMenu={(event) => event.preventDefault()}
                    >
                        {key === "back" ? <DeleteIcon /> : key === "check" ? <KeyTickIcon /> : key}
                    </button>
                )}
            </For>
            <Show when={way.shown()} keyed>
                {(digits) => (
                    <Guide
                        digits={digits}
                        at={lead().at}
                        whole={isWhole()}
                        walking={walking()}
                        pad={pad()}
                        going={way.going()}
                    />
                )}
            </Show>
        </div>
    );
}
