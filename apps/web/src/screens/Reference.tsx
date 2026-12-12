import { createMemo, createSignal, For, type JSX, onMount, Show } from "solid-js";

import Page from "../components/Page/Page";
import { useAppState } from "../state/AppState";
import styles from "./Reference.module.scss";

const LINE_DIGITS = 100;
const LINE_HEIGHT_PX = 28;
const OVERSCAN_LINES = 5;
// jsdom has no layout, so the viewport reads as zero tall.
const FALLBACK_VIEWPORT_PX = 600;

export default function Reference(): JSX.Element {
    const app = useAppState();
    const [scrollTop, setScrollTop] = createSignal(0);
    const [viewportHeight, setViewportHeight] = createSignal(FALLBACK_VIEWPORT_PX);
    const [jump, setJump] = createSignal("");
    const [highlight, setHighlight] = createSignal<number | null>(null);
    const [error, setError] = createSignal<string | null>(null);
    let viewport: HTMLDivElement | undefined;

    onMount(() => setViewportHeight(viewport?.clientHeight || FALLBACK_VIEWPORT_PX));

    const total = (): number => app.pi()?.length ?? 0;
    const lineCount = (): number => Math.ceil(total() / LINE_DIGITS);

    const visible = createMemo(() => {
        const first = Math.max(0, Math.floor(scrollTop() / LINE_HEIGHT_PX) - OVERSCAN_LINES);
        const last = Math.min(
            lineCount() - 1,
            Math.ceil((scrollTop() + viewportHeight()) / LINE_HEIGHT_PX) + OVERSCAN_LINES,
        );

        return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
    });

    const digitsOf = (line: number): string => {
        const from = line * LINE_DIGITS + 1;

        return app.pi()?.slice(from, Math.min(total(), from + LINE_DIGITS - 1)) ?? "";
    };

    const go = (): void => {
        const pos = Number(jump());

        if (jump().trim() === "" || !Number.isInteger(pos) || pos < 1 || pos > total()) {
            setHighlight(null);
            setError(`Enter a digit position from 1 to ${total()}`);

            return;
        }

        const top = Math.max(0, Math.floor((pos - 1) / LINE_DIGITS) * LINE_HEIGHT_PX - LINE_HEIGHT_PX);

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
                <p class={styles.index}>3.</p>
                <div
                    class={styles.viewport}
                    ref={viewport}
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
                                    <span class={styles.index}>{line * LINE_DIGITS + 1}</span>
                                    <span>
                                        <For each={[...digitsOf(line)]}>
                                            {(digit, i) => {
                                                const pos = line * LINE_DIGITS + i() + 1;

                                                return (
                                                    <span
                                                        class={styles.digit}
                                                        data-pos={pos}
                                                        data-gap={
                                                            pos % app.profile().digitGroup === 0
                                                                ? ""
                                                                : undefined
                                                        }
                                                        data-highlight={highlight() === pos ? "" : undefined}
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
