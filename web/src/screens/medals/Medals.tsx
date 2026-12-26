import { type ChunkMedal, MEDALS, type MedalId, type PiDigits } from "@spidrun/core";
import { createSignal, For, Show } from "solid-js";

import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { MEDAL_NAMES } from "../../lib/medalLook";
import { chunkCount } from "../../lib/words";
import { Medal } from "../../ui/Medal";
import { Sheet } from "../../ui/Sheet";
import page from "../home/Page.module.scss";
import { MedalRoom } from "./MedalRoom";
import styles from "./Medals.module.scss";

/** On the profile, the best ones the player has. */
const SHOWN = 3;
const BEST_FIRST = [...MEDALS].reverse();

interface MedalsProps {
    medals: readonly ChunkMedal[];
    pi: PiDigits;
    onVisit: (chunk: number) => void;
}

/** The best three medals with how many chunks have them, all nine in a sheet, and each with a screen of its own. */
export function Medals(props: MedalsProps) {
    const [isAll, setAll] = createSignal(false);
    const [looking, setLooking] = createSignal<MedalId | null>(null);
    const look = linger(looking, 200);
    const chunksWith = (id: MedalId) => props.medals.filter(({ medal }) => medal === id);
    const best = () =>
        BEST_FIRST.map(({ id }) => ({ id, many: chunksWith(id).length }))
            .filter(({ many }) => many > 0)
            .slice(0, SHOWN);
    /** The ones to get next, where there are fewer than fit. */
    const next = () => {
        const top = MEDALS.findIndex(({ id }) => id === best()[0]?.id);

        return MEDALS.slice(top + 1, top + 1 + SHOWN - best().length);
    };

    return (
        <section class={styles.medals}>
            <div class={page.title}>
                <h2>Medals</h2>
                <button type="button" onClick={() => setAll(true)}>
                    See all
                </button>
            </div>
            <div class={styles.best}>
                <For each={best()}>
                    {({ id, many }) => (
                        <button
                            type="button"
                            aria-label={`${MEDAL_NAMES[id]}, ${chunkCount(many)}`}
                            onClick={() => setLooking(id)}
                        >
                            <Medal medal={id} />
                            <b>{count(many)}</b>
                            <small>{MEDAL_NAMES[id]}</small>
                        </button>
                    )}
                </For>
                <For each={next()}>
                    {({ id }) => (
                        <button type="button" class={styles.next} onClick={() => setAll(true)}>
                            <Medal medal={id} />
                            <b>0</b>
                            <small>{MEDAL_NAMES[id]}</small>
                        </button>
                    )}
                </For>
            </div>
            <Sheet open={isAll()} title="Medals" cross onClose={() => setAll(false)}>
                <p>Once a chunk is learned, every digit you get right in it earns it XP.</p>
                <ul class={styles.all}>
                    <For each={BEST_FIRST}>
                        {({ id, at }) => {
                            const many = () => chunksWith(id).length;

                            return (
                                <li>
                                    <button
                                        type="button"
                                        disabled={many() === 0}
                                        onClick={() => setLooking(id)}
                                    >
                                        <Medal medal={id} />
                                        <b>{MEDAL_NAMES[id]}</b>
                                        <small>
                                            {many() > 0
                                                ? chunkCount(many())
                                                : at > 0
                                                  ? `${count(at)} XP`
                                                  : "Learn a chunk"}
                                        </small>
                                    </button>
                                </li>
                            );
                        }}
                    </For>
                </ul>
            </Sheet>
            <Show when={look.shown()} keyed>
                {(medal) => (
                    <MedalRoom
                        medal={medal}
                        chunks={chunksWith(medal)}
                        pi={props.pi}
                        going={look.going()}
                        onVisit={props.onVisit}
                        onClose={() => setLooking(null)}
                    />
                )}
            </Show>
        </section>
    );
}
