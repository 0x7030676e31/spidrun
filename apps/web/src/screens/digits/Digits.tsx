import { CHUNK, findTyped, type Overview, type PiDigits, type Plans } from "@spidrun/core";
import { createMemo, createSignal, onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { EASE_OUT, isCalm } from "../../lib/motion";
import { rememberAs } from "../../lib/remember";
import { whenChanged } from "../../lib/whenChanged";
import { BackBar } from "../../ui/BackBar";
import { Choices } from "../../ui/Choices";
import { CloseIcon, GroupsIcon, NextIcon, SearchIcon } from "../../ui/icons";
import { NumberSheet } from "../../ui/NumberSheet";
import { onKey } from "../../ui/onKey";
import { Sheet } from "../../ui/Sheet";
import styles from "./Digits.module.scss";
import { Leaf } from "./Leaf";
import { type Mark, PAGE, pageOf, type View } from "./pages";

const VIEWS = [
    { id: "10", name: "Ten at a time" },
    { id: "5", name: "Five at a time" },
    { id: "mine", name: "The way you learn them" },
] as const;

const readView = (value: unknown): View | null => VIEWS.find(({ id }) => id === value)?.id ?? null;

interface DigitsProps {
    overview: Overview;
    plans: Plans;
    pi: PiDigits;
    onBack: () => void;
}

/** Every digit there is, a thousand to a page, with a search and a way to jump. */
export function Digits(props: DigitsProps) {
    const all = props.pi.slice(1, props.pi.length);
    const pages = Math.ceil(props.pi.length / PAGE);
    const current = props.overview.learning.learned + 1;
    let book!: HTMLDivElement;
    let leaf!: HTMLDivElement;
    let title!: HTMLDivElement;
    let field!: HTMLInputElement;

    const [view, setView] = rememberAs<View>("digits-view", "10", readView);
    const [page, setPage] = createSignal(pageOf(Math.min(props.pi.length, current * CHUNK)));
    const [text, setText] = createSignal("");
    const [at, setAt] = createSignal(0);
    const [jumped, setJumped] = createSignal<number | null>(null);
    const [asking, setAsking] = createSignal<"digit" | "view" | null>(null);

    const found = createMemo(() => findTyped(all, text()));
    const isSearching = () => found().digits !== "";
    const matches = () => found().positions;
    /** The match or the digit the player went to. */
    const here = createMemo(() => {
        const position = isSearching() ? matches()[at()] : jumped();

        return position == null ? null : { position, size: isSearching() ? found().digits.length : 1 };
    });
    const others = createMemo(() => {
        const first = page() * PAGE + 1;
        const size = found().digits.length;

        return new Set(
            matches()
                .filter((position) => position + size > first && position < first + PAGE)
                .flatMap((position) => Array.from({ length: size }, (_, i) => position + i)),
        );
    });

    const markAt = (position: number): Mark | undefined => {
        const now = here();

        return now && position >= now.position && position < now.position + now.size
            ? "here"
            : others().has(position)
              ? "found"
              : undefined;
    };

    const toMark = (smooth: boolean): void => {
        const mark = leaf.querySelector<HTMLElement>("[data-mark=here]");

        if (mark) {
            const top = mark.getBoundingClientRect().top - leaf.getBoundingClientRect().top + leaf.scrollTop;
            leaf.scrollTo({
                top: top - leaf.clientHeight / 2.5,
                behavior: smooth && !isCalm() ? "smooth" : "instant",
            });
        }
    };

    /** Puts up another page. It comes from the side of the arrow, after the old one has left on the other. */
    const turnTo = (next: number, slides: boolean): void => {
        const by = Math.sign(next - page());

        if (by === 0) {
            return;
        }

        const old = leaf.cloneNode(true) as HTMLElement;
        const { scrollTop } = leaf;
        setPage(next);
        leaf.scrollTop = 0;

        if (isCalm()) {
            return;
        }

        if (!slides) {
            leaf.animate({ opacity: [0.3, 1] }, { duration: 160, easing: "ease-out" });
            return;
        }

        for (const gone of book.querySelectorAll("[data-gone]")) {
            gone.remove();
        }

        old.dataset.gone = "";
        old.inert = true;
        book.append(old);
        old.scrollTop = scrollTop;
        void old
            .animate(
                [
                    { opacity: 1, transform: "none" },
                    { opacity: 0, transform: `translateX(${by * -36}px)` },
                ],
                { duration: 110, easing: "ease-in", fill: "forwards" },
            )
            .finished.then(() => old.remove());

        for (const [part, far, delay] of [
            [leaf, 48, 110],
            [title, 14, 60],
        ] as const) {
            part.animate(
                [
                    { opacity: 0, transform: `translateX(${by * far}px)` },
                    { opacity: 1, transform: "none" },
                ],
                { duration: 260, delay, easing: EASE_OUT, fill: "backwards" },
            );
        }
    };

    const canTurn = (by: number): boolean =>
        isSearching() ? matches().length > 1 : page() + by >= 0 && page() + by < pages;

    /** From page to page or, while searching, from match to match. */
    const step = (by: 1 | -1): void => {
        if (!canTurn(by)) {
            return;
        }

        if (!isSearching()) {
            turnTo(page() + by, true);
            return;
        }

        setAt((at() + by + matches().length) % matches().length);
        const next = pageOf(matches()[at()] ?? 1);
        const isSame = next === page();
        turnTo(next, true);
        toMark(isSame);
    };

    const search = (typed: string): void => {
        setText(typed);
        setAt(0);
        const [first] = matches();

        if (first !== undefined) {
            turnTo(pageOf(first), false);
            toMark(false);
        }
    };

    const clear = (): void => {
        search("");
        field.value = "";
    };

    onKey((event) => {
        if (asking() !== null || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        const isInField = event.target === field;

        if (event.key === "Escape" && field.value !== "") {
            event.preventDefault();
            clear();
        } else if (event.key === "Enter" && isInField) {
            event.preventDefault();
            step(event.shiftKey ? -1 : 1);
        } else if (!isInField && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
            event.preventDefault();
            step(event.key === "ArrowLeft" ? -1 : 1);
        }
    });

    onMount(() => {
        const mine = leaf.querySelector<HTMLElement>(`[data-chunk="${current}"]`);

        if (mine) {
            leaf.scrollTop = mine.offsetTop - 8;
        }
    });

    // The marks are where they were, but their lines may not be.
    whenChanged(view, () => toMark(false));

    return (
        <main class={styles.page}>
            <BackBar title="Look up digits" onBack={props.onBack}>
                <button type="button" aria-label="How digits are grouped" onClick={() => setAsking("view")}>
                    <GroupsIcon />
                </button>
            </BackBar>
            <label class={styles.field}>
                <SearchIcon />
                <input
                    ref={field}
                    type="text"
                    inputMode="decimal"
                    enterkeyhint="search"
                    autocomplete="off"
                    placeholder="Find a number in pi"
                    aria-label="Find a number in pi"
                    onInput={(event) => search(event.currentTarget.value)}
                />
                <Show when={text() !== ""}>
                    <button type="button" class={styles.clear} aria-label="Clear" onClick={clear}>
                        <CloseIcon />
                    </button>
                </Show>
            </label>
            <div class={styles.turner}>
                <button
                    type="button"
                    class={styles.arrow}
                    disabled={!canTurn(-1)}
                    aria-label={isSearching() ? "Previous match" : "Previous 1,000 digits"}
                    onClick={() => step(-1)}
                >
                    <NextIcon />
                </button>
                <div ref={title} class={styles.where} aria-live="polite">
                    <Show
                        when={isSearching()}
                        fallback={
                            <button type="button" onClick={() => setAsking("digit")}>
                                <b>
                                    {count(page() * PAGE + 1)}–{count((page() + 1) * PAGE)}
                                </b>
                                <small class={styles.jump}>Go to a digit</small>
                            </button>
                        }
                    >
                        <Show
                            when={here()}
                            fallback={
                                <>
                                    <b>Not found</b>
                                    <small>in the first {count(props.pi.length)} digits</small>
                                </>
                            }
                        >
                            {(match) => (
                                <>
                                    <b>Digit {count(match().position)}</b>
                                    <small>
                                        {matches().length === 1
                                            ? "The only one"
                                            : `${count(at() + 1)} of ${count(matches().length)}`}
                                    </small>
                                </>
                            )}
                        </Show>
                    </Show>
                </div>
                <button
                    type="button"
                    class={styles.arrow}
                    disabled={!canTurn(1)}
                    aria-label={isSearching() ? "Next match" : "Next 1,000 digits"}
                    onClick={() => step(1)}
                >
                    <NextIcon />
                </button>
            </div>
            <div ref={book} class={styles.book}>
                <Leaf
                    ref={leaf}
                    page={page()}
                    current={current}
                    view={view()}
                    plans={props.plans}
                    pi={props.pi}
                    markAt={markAt}
                />
            </div>
            <NumberSheet
                open={asking() === "digit"}
                title="Go to digit"
                now={here()?.position ?? page() * PAGE + 1}
                least={1}
                most={props.pi.length}
                says={(n) =>
                    n === null || n < 1
                        ? "Digit 1 is the first after the point."
                        : `It's in chunk ${count(Math.ceil(n / CHUNK))}`
                }
                onPick={(position) => {
                    const isSame = pageOf(position) === page();
                    setAsking(null);
                    setJumped(position);
                    turnTo(pageOf(position), true);
                    toMark(isSame);
                }}
                onClose={() => setAsking(null)}
            />
            <Sheet open={asking() === "view"} title="Show digits" cross onClose={() => setAsking(null)}>
                <Choices label="Show digits" choices={VIEWS} picked={view()} onPick={setView} />
            </Sheet>
        </main>
    );
}
