import { type ItemId, itemOf, type PiDigits, type Worn } from "@spidrun/core";
import { createSignal, For, Match, onCleanup, onMount, Show, Switch, useContext } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, EASE_OUT } from "../../lib/motion";
import { ITEM_NAMES, reachedWords } from "../../lib/rewardWords";
import { startShow } from "../../lib/show";
import { Rho, Wearing } from "../../ui/Rho";
import { digitField, type Field } from "../chests/field";
import { CHEST_LIGHT } from "../chests/looks";
import { KeysArt, ON_RHO, RewardArt, WearArt } from "../wardrobe/WearArt";
import { Actions } from "./Actions";
import { type Aura, aura } from "./aura";
import styles from "./EarnedPage.module.scss";
import type { ResultProps } from "./endings";
import { onResultKeys } from "./keys";

/** Light gathers before the first thing is there, in ms. */
const GATHERS = 520;
const POPS = 460;
/** How long each of several is looked at before it goes to its place, less when there are many. */
const LOOK = 520;
const LOOK_OF_MANY = 220;
const GOES = 380;
/** More than this have no room for their names. */
const NAMED = 6;

interface EarnedPageProps extends ResultProps {
    items: readonly ItemId[];
    pi: PiDigits;
}

/** Things that no coins buy, right after what earned them. They come out of the light the way they do out of a chest. */
export function EarnedPage(props: EarnedPageProps) {
    const { items } = props;
    const [only] = items;
    const from = only && itemOf(only).from;
    const isOne = items.length === 1;
    const show = startShow();
    /** The one that is large now, and none after the last of several. */
    const [at, setAt] = createSignal(show.isFast && !isOne ? items.length : 0);
    const [ready, setReady] = createSignal(show.isFast);
    let field!: HTMLCanvasElement;
    let around!: HTMLDivElement;
    let prop!: HTMLDivElement;
    let words: HTMLDivElement | undefined;
    const tiles: HTMLElement[] = [];
    let back: Field | undefined;
    let specks: Aura | undefined;

    const pop = (): void => {
        prop.style.opacity = "";

        if (show.isFast) {
            return;
        }

        prop.animate(
            [
                { opacity: 0, transform: "translateY(24px) scale(0.2)", easing: EASE_OUT },
                { opacity: 1, offset: 0.25 },
                { transform: "translateY(-10px) scale(1.14)", offset: 0.6, easing: "ease-in-out" },
                { transform: "scale(0.98)", offset: 0.85, easing: "ease-in-out" },
                { transform: "none" },
            ],
            { duration: POPS },
        );
        specks?.burst(CHEST_LIGHT.earned.shine, !isOne);
        back?.wave(isOne ? 0.8 : 0.5);
        feedback("claim");
    };

    /** The large one shrinks into its place among the others. */
    const settle = async (tile: HTMLElement): Promise<void> => {
        const art = tile.querySelector("[data-art]");

        if (art && !show.isFast) {
            const [big, small] = [prop.getBoundingClientRect(), art.getBoundingClientRect()];
            const [x, y] = [
                small.left + small.width / 2 - big.left - big.width / 2,
                small.top + small.height / 2 - big.top - big.height / 2,
            ];
            const scale = small.width / big.width;
            prop.animate(
                [
                    { transform: "none", easing: "cubic-bezier(0.5, 0, 0.7, 0.4)" },
                    {
                        transform: `translate(${x * 0.45}px, ${y * 0.4}px) scale(${(1 + scale) / 2})`,
                        offset: 0.5,
                        easing: "cubic-bezier(0.3, 0.6, 0.4, 1)",
                    },
                    { transform: `translate(${x}px, ${y}px) scale(${scale})` },
                ],
                { duration: GOES },
            );
            await show.rest(GOES);
            prop.style.opacity = "0";
        }

        land(tile);
    };

    const land = (tile: HTMLElement): void => {
        tile.removeAttribute("data-hidden");

        if (!show.isFast) {
            tile.querySelector("[data-art]")?.animate(
                [
                    { transform: "scale(1.16, 0.9)" },
                    { transform: "scale(0.97, 1.04)", offset: 0.5 },
                    { transform: "none" },
                ],
                { duration: 260, easing: "ease-out" },
            );

            for (const name of tile.querySelectorAll("b")) {
                comeIn(name, 0, "translateY(5px)", 200);
            }
        }
    };

    const run = async (): Promise<void> => {
        if (!show.isFast) {
            prop.style.opacity = "0";
            specks?.gather(GATHERS, CHEST_LIGHT.earned.shine);
        }

        await show.rest(GATHERS);

        for (const i of items.keys()) {
            setAt(i);
            pop();
            await show.rest(isOne ? POPS * 0.5 : POPS + (items.length > 3 ? LOOK_OF_MANY : LOOK));
            const tile = tiles[i];

            if (tile) {
                await settle(tile);
            }
        }

        if (words) {
            words.style.visibility = "";

            if (!show.isFast) {
                comeIn(words, 0, "translateY(12px)", 320);
            }
        }

        if (!isOne) {
            setAt(items.length);
        }

        await show.rest(420);
        setReady(true);
    };

    onMount(() => {
        const digits = props.pi.slice(1, 400);
        back = digitField(field, prop, digits, "earned", false);
        specks = aura(around, digits, prop.clientWidth / 2, 0);
        void run();
        onCleanup(() => {
            back?.stop();
            specks?.stop();
            show.stop();
        });
    });

    onResultKeys(
        ready,
        () => show.hurry(),
        () => props.onDone(),
    );

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main class={styles.page} onClick={() => show.hurry()}>
            <canvas ref={field} class={styles.field} />
            <div class={styles.stage} aria-hidden="true">
                <div class={styles.glow} />
                <div ref={around} class={styles.around} />
                <div ref={prop} class={styles.prop}>
                    <Show when={items[at()]} keyed>
                        {(item) => (isOne ? <Thing item={item} /> : <RewardArt item={item} />)}
                    </Show>
                </div>
            </div>
            <div class={styles.panel}>
                <h1>{isOne ? "Something new!" : `${count(items.length)} new things!`}</h1>
                <Show
                    when={isOne && only}
                    fallback={
                        <ul
                            style={{ "--in-row": items.length === 4 ? 2 : 3 }}
                            data-many={items.length > NAMED || undefined}
                        >
                            <For each={items}>
                                {(id) => (
                                    <li
                                        ref={(el) => tiles.push(el)}
                                        data-hidden={show.isFast ? undefined : ""}
                                    >
                                        <span class={styles.art} data-art>
                                            <RewardArt item={id} />
                                        </span>
                                        <b>{ITEM_NAMES[id]}</b>
                                    </li>
                                )}
                            </For>
                        </ul>
                    }
                >
                    {(id) => (
                        <div
                            ref={words}
                            class={styles.words}
                            style={{ visibility: show.isFast ? undefined : "hidden" }}
                        >
                            <b>{ITEM_NAMES[id()]}</b>
                            <Show when={from}>{(feat) => <p>For {reachedWords(feat())}</p>}</Show>
                        </div>
                    )}
                </Show>
                <div class={styles.foot}>
                    <Actions {...props} ready={ready()} />
                </div>
            </div>
        </main>
    );
}

/** On Rho with the rest of what he has on, or on a keypad as the player has it. */
function Thing(props: { item: ItemId }) {
    const wearing = useContext(Wearing);
    const { slot } = itemOf(props.item);
    const worn = (): Worn => ({ ...wearing(), [slot]: props.item });

    return (
        <Switch fallback={<WearArt item={props.item} />}>
            <Match when={ON_RHO.has(slot)}>
                <Rho mood="proud" worn={worn()} />
            </Match>
            <Match when={slot === "keys" || slot === "shape"}>
                <KeysArt item={worn().keys} shape={worn().shape} rows={2} />
            </Match>
        </Switch>
    );
}
