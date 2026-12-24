import type { PiDigits } from "@spidrun/core";
import { createSignal, For, onMount, Show } from "solid-js";

import type { IntroId } from "../../lib/intros";
import { comeIn, isCalm } from "../../lib/motion";
import { Button } from "../../ui/Button";
import { CloseIcon } from "../../ui/icons";
import { onEscape, onKey } from "../../ui/onKey";
import { Playing } from "./art";
import styles from "./Intro.module.scss";
import { INTRO_NAMES, slidesFor } from "./slides";

interface IntroProps {
    id: IntroId;
    pi: PiDigits;
    /** Only looked at again, so nothing starts after it. */
    again: boolean;
    onStart: () => void;
    onBack: () => void;
}

/** What a kind of run is about, before the first one of it. Swiped, or turned with the button. */
export function Intro(props: IntroProps) {
    const slides = slidesFor(props.id, props.pi);
    const [at, setAt] = createSignal(0);
    /** The furthest slide that was in view. All pictures are there from the start, and each moves once it is seen. */
    const [seen, setSeen] = createSignal(0);
    let track!: HTMLDivElement;
    let page!: HTMLElement;

    const isLast = () => at() === slides.length - 1;

    const turnTo = (i: number): void => {
        const to = Math.max(0, Math.min(slides.length - 1, i));
        track.scrollTo({ left: to * track.clientWidth, behavior: isCalm() ? "auto" : "smooth" });
    };

    const goOn = (): void => (isLast() ? props.onStart() : turnTo(at() + 1));

    onMount(() => {
        comeIn(page, 0, "translateY(14px)", 280);
        page.querySelector<HTMLElement>("footer button")?.focus({ preventScroll: true });

        // Turning the phone keeps the same slide in view.
        const sized = new ResizeObserver(() => {
            track.scrollLeft = at() * track.clientWidth;
        });
        sized.observe(track);
    });

    onEscape(() => props.onBack());

    onKey((event) => {
        const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];

        if (by) {
            event.preventDefault();
            turnTo(at() + by);
        }
    });

    return (
        <main ref={page} class={styles.page} data-mercy={props.id === "mercy" || undefined}>
            <header>
                <button type="button" aria-label="Close" onClick={() => props.onBack()}>
                    <CloseIcon />
                </button>
                <h1>{INTRO_NAMES[props.id]}</h1>
            </header>
            <div
                ref={track}
                class={styles.track}
                onScroll={() => {
                    const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
                    setAt(i);
                    setSeen((most) => Math.max(most, i));
                }}
            >
                <For each={slides}>
                    {(slide, i) => (
                        <section aria-hidden={i() !== at()} data-playing={i() <= seen() || undefined}>
                            <div class={styles.art} aria-hidden="true">
                                <Playing.Provider value={() => i() <= seen()}>{slide.art()}</Playing.Provider>
                            </div>
                            <div class={styles.words}>
                                <h2>{slide.title}</h2>
                                <p>{slide.text}</p>
                            </div>
                        </section>
                    )}
                </For>
            </div>
            <div class={styles.dots} role="img" aria-label={`${at() + 1} of ${slides.length}`}>
                <For each={slides}>{(_, i) => <i data-on={i() === at() || undefined} />}</For>
            </div>
            <footer>
                <Button kind="main" onClick={goOn}>
                    {isLast() ? (props.again ? "Done" : "Start") : "Next"}
                </Button>
                <Show when={!props.again}>
                    <div class={styles.skip} data-off={isLast() || undefined}>
                        <Button kind="quiet" onClick={() => props.onStart()}>
                            Skip
                        </Button>
                    </div>
                </Show>
            </footer>
        </main>
    );
}
