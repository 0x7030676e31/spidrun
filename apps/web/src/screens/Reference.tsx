import { createMemo, createSignal, For, type JSX, onCleanup, onMount, Show } from "solid-js";

import Page from "../components/Page/Page";
import { digitsPerRow } from "../lib/rowLength";
import { useAppState } from "../state/AppState";
import styles from "./Reference.module.scss";

// Rows hold 100 digits until the width is measured, and wherever ResizeObserver is missing.
const DEFAULT_ROW = 100;
// Room for the label, the "3." column, the gaps and the padding, in characters, until a row can be measured.
const ROW_CHROME_CH = 13;
const LINE_HEIGHT_PX = 28;
const OVERSCAN_LINES = 5;
// jsdom has no layout, so the viewport reads as zero tall.
const FALLBACK_VIEWPORT_PX = 600;

interface ReferenceProps {
    /** Fixes the row length instead of measuring it; for tests, where jsdom has no layout. */
    rowLength?: number;
}

/** Width of a row that isn't digits: from the row's left edge to the digits, plus its right padding. */
function rowChromePx(viewport: HTMLElement, charPx: number): number {
    const line = viewport.querySelector<HTMLElement>("[data-line]");
    const digits = line?.lastElementChild;

    if (line == null || !(digits instanceof HTMLElement)) {
        return ROW_CHROME_CH * charPx;
    }

    return digits.offsetLeft + (Number.parseFloat(getComputedStyle(line).paddingRight) || 0);
}

export default function Reference(p: ReferenceProps): JSX.Element {
    const app = useAppState();
    const [measured, setMeasured] = createSignal(DEFAULT_ROW);
    const [scrollTop, setScrollTop] = createSignal(0);
    const [viewportHeight, setViewportHeight] = createSignal(FALLBACK_VIEWPORT_PX);
    const [jump, setJump] = createSignal("");
    const [highlight, setHighlight] = createSignal<number | null>(null);
    const [error, setError] = createSignal<string | null>(null);
    let viewport: HTMLDivElement | undefined;
    let probe: HTMLSpanElement | undefined;

    const rowLength = (): number => p.rowLength ?? measured();

    // The list renders only once the digits have loaded, so measuring starts from its ref, not from mount.
    const measure = (target: HTMLDivElement): void => {
        viewport = target;

        if (typeof ResizeObserver === "undefined") {
            return;
        }

        const observer = new ResizeObserver(() => {
            const charPx = (probe?.getBoundingClientRect().width ?? 0) / 10;

            if (charPx > 0) {
                setMeasured(
                    digitsPerRow(
                        target.clientWidth - rowChromePx(target, charPx),
                        charPx,
                        app.profile().digitGroup,
                    ),
                );
            }

            setViewportHeight(target.clientHeight || FALLBACK_VIEWPORT_PX);
        });

        observer.observe(target);
        onCleanup(() => observer.disconnect());
    };

    onMount(() => setViewportHeight(viewport?.clientHeight || FALLBACK_VIEWPORT_PX));

    const total = (): number => app.pi()?.length ?? 0;
    const lineCount = (): number => Math.ceil(total() / rowLength());

    const visible = createMemo(() => {
        const first = Math.max(0, Math.floor(scrollTop() / LINE_HEIGHT_PX) - OVERSCAN_LINES);
        const last = Math.min(
            lineCount() - 1,
            Math.ceil((scrollTop() + viewportHeight()) / LINE_HEIGHT_PX) + OVERSCAN_LINES,
        );

        return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
    });

    const digitsOf = (line: number): string => {
        const from = line * rowLength() + 1;

        return app.pi()?.slice(from, Math.min(total(), from + rowLength() - 1)) ?? "";
    };

    const go = (): void => {
        const pos = Number(jump());

        if (jump().trim() === "" || !Number.isInteger(pos) || pos < 1 || pos > total()) {
            setHighlight(null);
            setError(`Enter a digit position from 1 to ${total()}`);

            return;
        }

        const top = Math.max(0, Math.floor((pos - 1) / rowLength()) * LINE_HEIGHT_PX - LINE_HEIGHT_PX);

        setError(null);
        setHighlight(pos);
        setScrollTop(top);

        if (viewport !== undefined) {
            viewport.scrollTop = top;
        }
    };

    return (
        <Page title="Reference" tab>
            <form
                class={styles.jump}
                onSubmit={(event) => {
                    event.preventDefault();
                    go();
                }}
            >
                <label>
                    Jump to digit
                    <input
                        type="number"
                        inputMode="numeric"
                        value={jump()}
                        onInput={(event) => setJump(event.currentTarget.value)}
                    />
                </label>
                <button type="button" onClick={go}>
                    Go
                </button>
            </form>
            <Show when={error()}>
                {(message) => (
                    <p class={styles.error} role="alert">
                        {message()}
                    </p>
                )}
            </Show>
            <Show when={app.pi()} fallback={<p>Loading digits</p>}>
                <span class={styles.probe} ref={probe} aria-hidden="true">
                    0000000000
                </span>
                <div
                    class={styles.viewport}
                    ref={measure}
                    onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
                >
                    <div style={{ height: `${lineCount() * LINE_HEIGHT_PX}px` }}>
                        <For each={visible()}>
                            {(line) => (
                                <div
                                    class={styles.line}
                                    data-line={line}
                                    style={{
                                        top: `${line * LINE_HEIGHT_PX}px`,
                                        height: `${LINE_HEIGHT_PX}px`,
                                    }}
                                >
                                    <span class={styles.index} data-label>
                                        {line * rowLength() + 1}
                                    </span>
                                    <span class={styles.lead}>
                                        <Show when={line === 0}>
                                            <span data-leading>3.</span>
                                        </Show>
                                    </span>
                                    <span>
                                        <For each={[...digitsOf(line)]}>
                                            {(digit, i) => {
                                                const pos = (): number => line * rowLength() + i() + 1;

                                                return (
                                                    <span
                                                        class={styles.digit}
                                                        data-pos={pos()}
                                                        data-gap={
                                                            pos() % app.profile().digitGroup === 0
                                                                ? ""
                                                                : undefined
                                                        }
                                                        data-highlight={
                                                            highlight() === pos() ? "" : undefined
                                                        }
                                                    >
                                                        {digit}
                                                    </span>
                                                );
                                            }}
                                        </For>
                                    </span>
                                </div>
                            )}
                        </For>
                    </div>
                </div>
            </Show>
        </Page>
    );
}
