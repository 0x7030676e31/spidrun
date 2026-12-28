import { type Activity, nextReview, type Overview, reviewOthers } from "@spidrun/core";
import { createSignal, For, Show } from "solid-js";

import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { whenChanged } from "../../lib/whenChanged";
import { listOf, whyReview } from "../../lib/words";
import { BlanksIcon, TickIcon } from "../../ui/icons";
import { Medal } from "../../ui/Medal";
import { SetupPage } from "../../ui/SetupPage";
import { Sheet } from "../../ui/Sheet";
import styles from "./Review.module.scss";

interface ReviewProps {
    overview: Overview;
    onStart: (activity: Activity) => void;
    onBack: () => void;
}

/** Before a review: the chunk that needs it most, or another one, and where the short ones come from. */
export function Review(props: ReviewProps) {
    const [picked, setPicked] = createSignal<number | null>(null);
    const [choosing, setChoosing] = createSignal(false);
    const recall = () => props.overview.recall;
    const medalOf = (chunk: number) => props.overview.medals[chunk - 1]?.medal ?? "bronze";
    const today = () => props.overview.today.day;
    const main = () =>
        recall().chunks.find(({ chunk }) => chunk === picked()) ?? nextReview(recall(), today());

    return (
        <Show when={main()}>
            {(main) => {
                const others = () => reviewOthers(main().chunk, recall()).sort((a, b) => a - b);

                return (
                    <>
                        <SetupPage
                            title="Review"
                            mood="thinking"
                            text="One whole chunk, then a few short ones. Mistakes are fine here."
                            onStart={() => props.onStart({ mode: "review", chunk: main().chunk })}
                            onBack={props.onBack}
                        >
                            <section class={styles.set}>
                                <h2>Today's set</h2>
                                <div>
                                    <button type="button" onClick={() => setChoosing(true)}>
                                        <Medal medal={medalOf(main().chunk)} />
                                        <Words
                                            name={`Chunk ${count(main().chunk)}`}
                                            text={whyReview(main(), today())}
                                        />
                                        <em>Change</em>
                                    </button>
                                    <p>
                                        <BlanksIcon />
                                        <Words
                                            name="Three short ones"
                                            text={
                                                others()[0] === main().chunk
                                                    ? "From the same chunk"
                                                    : `From ${others().length === 1 ? "chunk" : "chunks"} ${listOf(others())}`
                                            }
                                        />
                                    </p>
                                </div>
                            </section>
                        </SetupPage>
                        <Sheet
                            open={choosing()}
                            title="Choose a chunk"
                            cross
                            wide
                            onClose={() => setChoosing(false)}
                        >
                            <ul class={styles.list}>
                                <For each={recall().chunks}>
                                    {(one) => (
                                        <li>
                                            <button
                                                type="button"
                                                aria-current={one.chunk === main().chunk || undefined}
                                                onClick={() => {
                                                    setPicked(one.chunk);
                                                    setChoosing(false);
                                                }}
                                            >
                                                <span>
                                                    <b>Chunk {count(one.chunk)}</b>
                                                    <small>{whyReview(one, today())}</small>
                                                </span>
                                                <TickIcon />
                                            </button>
                                        </li>
                                    )}
                                </For>
                            </ul>
                        </Sheet>
                    </>
                );
            }}
        </Show>
    );
}

function Words(props: { name: string; text: string }) {
    let words!: HTMLSpanElement;

    whenChanged(
        () => props.name + props.text,
        () => comeIn(words, 0, "translateY(6px)", 220),
    );

    return (
        <span ref={words}>
            <b>{props.name}</b>
            <small>{props.text}</small>
        </span>
    );
}
