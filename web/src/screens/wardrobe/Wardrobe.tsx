import {
    canBuy,
    FIRST_WORN,
    ITEMS,
    type Item,
    type ItemId,
    itemOf,
    SLOTS,
    type Slot,
    type Worn,
} from "@spidrun/core";
import { batch, createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";

import type { Reply } from "../../account/account";
import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, isCalm } from "../../lib/motion";
import { featWords, ITEM_NAMES, SLOT_NAMES } from "../../lib/rewardWords";
import { arrowTo } from "../../ui/arrows";
import { Button } from "../../ui/Button";
import { BuySheet, type Offer } from "../../ui/BuySheet";
import { burst } from "../../ui/burst";
import { CoinIcon, LockIcon, TickIcon } from "../../ui/icons";
import { Rho } from "../../ui/Rho";
import type { RhoMood } from "../../ui/rhoArt";
import { Segments } from "../../ui/Segments";
import { PageHead } from "../profile/PageHead";
import styles from "./Wardrobe.module.scss";
import { KeysArt, WearArt } from "./WearArt";

/** How long Rho is glad about something new, in ms. */
const GLAD = 1800;

interface WardrobeProps {
    coins: number;
    owned: ReadonlySet<ItemId>;
    worn: Worn;
    onWear: (worn: Worn) => void;
    onBuy: (item: ItemId) => Promise<Reply>;
    onBack: () => void;
}

/** Everything to wear, to try on, buy and change in one place. A tap only tries something on. */
export function Wardrobe(props: WardrobeProps) {
    let stage!: HTMLDivElement;
    let rack!: HTMLDivElement;
    let calmDown: ReturnType<typeof setTimeout> | undefined;
    const [slot, setSlot] = createSignal<Slot>("head");
    /** What is tried on in each place, so a whole outfit can be seen together. */
    const [tries, setTries] = createSignal<Partial<Worn>>({});
    const [mood, setMood] = createSignal<RhoMood>("happy");
    const [buying, setBuying] = createSignal<ItemId | null>(null);
    const tried = () => tries()[slot()] ?? null;
    const setTried = (id: ItemId | null): void => {
        const { [slot()]: _, ...others } = tries();
        setTries(id ? { ...others, [slot()]: id } : others);
    };
    const items = (): readonly Item[] => ITEMS.filter((item) => item.slot === slot());
    const picked = () => tried() ?? props.worn[slot()];
    const isOn = (id: ItemId) => props.worn[slot()] === id;
    const isOwn = (id: ItemId) => props.owned.has(id);

    /** Rho, or the keypad, gives a little when something changes. */
    const squash = (): void => {
        if (!isCalm()) {
            stage.firstElementChild?.animate(
                [
                    { transform: "scale(0.94, 0.97)" },
                    { transform: "scale(1.03, 1.02)", offset: 0.45 },
                    { transform: "none" },
                ],
                { duration: 260, easing: "ease-out" },
            );
        }
    };

    const feel = (next: RhoMood): void => {
        clearTimeout(calmDown);
        setMood(next);
        calmDown = setTimeout(() => setMood("happy"), GLAD);
    };

    const showTiles = (delay = 0): void => {
        for (const [i, tile] of [...rack.children].entries()) {
            comeIn(tile, delay + 25 * i, "translateY(10px)", 260);
        }
    };

    const look = (next: Slot): void => {
        setSlot(next);
        rack.scrollTop = 0;
        showTiles();
        squash();
    };

    /** The same thing tapped again goes back to what is worn. */
    const pick = (id: ItemId): void => {
        setTried(isOn(id) || tried() === id ? null : id);
        feedback("key");
        squash();
    };

    const move = (event: KeyboardEvent): void => {
        const all = items();
        const next = arrowTo(
            event,
            all.findIndex(({ id }) => id === picked()),
            all.length,
        );
        const item = all[next ?? -1];

        if (next !== null && item) {
            setTried(isOn(item.id) ? null : item.id);
            squash();
            rack.querySelectorAll("button")[next]?.focus();
        }
    };

    const wear = (id: ItemId | null): void => {
        batch(() => {
            props.onWear({ ...props.worn, [slot()]: id });
            setTried(null);
        });
        feedback("claim");
        squash();

        if (id && slot() !== "keys") {
            feel("proud");
        }
    };

    /** What was tried on and bought stays on. */
    const bought = (): void => {
        batch(() => {
            props.onWear({ ...props.worn, [slot()]: buying() });
            setTried(null);
            setBuying(null);
        });
        feedback("better");
        burst(stage);
        squash();

        if (slot() !== "keys") {
            feel("cheer");
        }
    };

    onMount(() => {
        comeIn(stage, 60, "scale(0.7)", 320);
        showTiles(100);
        onCleanup(() => clearTimeout(calmDown));
    });

    const offer = createMemo((): Offer | null => {
        const id = buying();

        return id && { name: ITEM_NAMES[id], price: itemOf(id).price ?? 0, art: () => <WearArt item={id} /> };
    });

    const buy = async (): Promise<Reply> => {
        const id = buying();

        return id ? props.onBuy(id) : "gone";
    };

    const lineOf = (id: ItemId): string => {
        const { price, from } = itemOf(id);

        if (isOn(id)) {
            return slot() === "keys" ? "In use" : "Rho has it on";
        }

        return isOwn(id)
            ? "Yours"
            : from
              ? featWords(from)
              : (price ?? 0) > props.coins
                ? `${count((price ?? 0) - props.coins)} more needed`
                : "Just trying it on";
    };

    const Deal = (deal: { id: ItemId }) => {
        const price = () => itemOf(deal.id).price ?? 0;

        return (
            <Show
                when={isOwn(deal.id)}
                fallback={
                    <Show when={price() > 0}>
                        <Button
                            kind="main"
                            disabled={!canBuy(deal.id, props.owned, props.coins)}
                            aria-label={`Buy ${ITEM_NAMES[deal.id]} for ${count(price())} decimals`}
                            onClick={() => setBuying(deal.id)}
                        >
                            <span class={styles.price}>
                                <CoinIcon />
                                {count(price())}
                            </span>
                        </Button>
                    </Show>
                }
            >
                <Show
                    when={isOn(deal.id)}
                    fallback={
                        <Button kind="main" onClick={() => wear(deal.id)}>
                            {slot() === "keys" ? "Use it" : "Put on"}
                        </Button>
                    }
                >
                    {/* There is always a headband and a keypad. */}
                    <Show when={FIRST_WORN[slot()] === null}>
                        <Button kind="main" onClick={() => wear(null)}>
                            Take off
                        </Button>
                    </Show>
                </Show>
            </Show>
        );
    };

    return (
        <>
            <PageHead title="Wardrobe" onBack={props.onBack} />
            <main class={styles.wardrobe}>
                <div ref={stage} class={styles.stage}>
                    <Show
                        when={slot() === "keys"}
                        fallback={<Rho mood={mood()} worn={{ ...props.worn, ...tries() }} />}
                    >
                        <div class={styles.keypad}>
                            <KeysArt item={picked()} rows={3} />
                        </div>
                    </Show>
                </div>
                <div class={styles.kinds}>
                    <Segments
                        title="What to change"
                        bare
                        options={SLOTS}
                        name={(id) => SLOT_NAMES[id]}
                        picked={slot()}
                        onPick={look}
                    />
                </div>
                <div
                    ref={rack}
                    class={styles.rack}
                    role="radiogroup"
                    tabIndex={-1}
                    aria-label={SLOT_NAMES[slot()]}
                    onKeyDown={move}
                >
                    <For each={items()}>
                        {({ id, price }, i) => (
                            // biome-ignore lint/a11y/useSemanticElements: a radio input can't be the whole tile that is pressed.
                            <button
                                type="button"
                                class={styles.tile}
                                role="radio"
                                aria-checked={picked() === id}
                                tabIndex={(picked() === null ? i() === 0 : picked() === id) ? 0 : -1}
                                aria-label={`${ITEM_NAMES[id]}, ${isOwn(id) || !price ? lineOf(id) : `${count(price)} decimals`}`}
                                data-far={(!isOwn(id) && !price) || undefined}
                                onClick={() => pick(id)}
                            >
                                <span class={styles.art}>
                                    <WearArt item={id} />
                                </span>
                                <small class={styles.state}>
                                    <Show
                                        when={isOwn(id)}
                                        fallback={
                                            price ? (
                                                <>
                                                    <CoinIcon />
                                                    {count(price)}
                                                </>
                                            ) : (
                                                <LockIcon />
                                            )
                                        }
                                    >
                                        <Show when={isOn(id)} fallback="Yours">
                                            <i class={styles.tick}>
                                                <TickIcon />
                                            </i>
                                        </Show>
                                    </Show>
                                </small>
                            </button>
                        )}
                    </For>
                </div>
                <div class={styles.deal}>
                    <div>
                        <p class={styles.words} aria-live="polite">
                            <Show
                                when={picked()}
                                fallback={
                                    <>
                                        <b>Nothing on</b>
                                        <small>Tap something to try it on</small>
                                    </>
                                }
                            >
                                {(id) => (
                                    <>
                                        <b>{ITEM_NAMES[id()]}</b>
                                        <small>{lineOf(id())}</small>
                                    </>
                                )}
                            </Show>
                        </p>
                        <Show when={picked()}>{(id) => <Deal id={id()} />}</Show>
                    </div>
                </div>
            </main>
            <BuySheet
                offer={offer()}
                coins={props.coins}
                onBuy={buy}
                onBought={bought}
                onClose={() => setBuying(null)}
            />
        </>
    );
}
