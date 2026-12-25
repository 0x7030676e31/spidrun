import {
    type Achieved,
    canBuy,
    FIRST_WORN,
    featProgress,
    ITEMS,
    type Item,
    type ItemId,
    isReached,
    itemOf,
    type Slot,
    type Worn,
} from "@spidrun/core";
import { batch, createMemo, createSignal, For, Match, onCleanup, onMount, Show, Switch } from "solid-js";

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
import { InUse, ON_RHO, WearArt } from "./WearArt";
import { Wish } from "./Wish";

/** How long Rho is glad about something new, in ms. */
const GLAD = 1800;

const ROOMS = ["rho", "app"] as const;
type Room = (typeof ROOMS)[number];
const ROOM_NAMES: Record<Room, string> = { rho: "Rho", app: "The app" };
const KINDS: Record<Room, readonly Slot[]> = {
    rho: ["head", "eyes", "neck", "paw", "band"],
    app: ["keys", "shape", "digits", "path", "share"],
};

interface WardrobeProps {
    coins: number;
    owned: ReadonlySet<ItemId>;
    achieved: Achieved;
    worn: Worn;
    /** What the player saves up for. */
    wish: ItemId | null;
    onWish: (item: ItemId | null) => void;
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
    const isForRho = () => ON_RHO.has(slot());
    /** Nothing has to be done before it can be bought. */
    const isOpen = (id: ItemId): boolean => {
        const { needs } = itemOf(id);

        return !needs || isReached(needs, props.achieved);
    };
    const priceOf = (id: ItemId): number => itemOf(id).price ?? 0;
    const canPay = (id: ItemId): boolean => canBuy(id, props.owned, props.coins, props.achieved);
    const wish = () => (props.wish && !isOwn(props.wish) ? props.wish : null);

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
        if (next === slot()) {
            return;
        }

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

        if (id && isForRho()) {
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

        if (isForRho()) {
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
        const { price = 0, needs, from } = itemOf(id);

        if (isOn(id)) {
            return isForRho() ? "Rho has it on" : "In use";
        }

        if (isOwn(id)) {
            return "Yours";
        }

        const feat = from ?? (needs && !isReached(needs, props.achieved) ? needs : null);

        if (feat) {
            const { now, of } = featProgress(feat, props.achieved);

            // The ranks of medals have names, not numbers.
            return feat.kind === "medal"
                ? featWords(feat)
                : `${featWords(feat)}: ${count(now)} of ${count(of)}`;
        }

        return price > props.coins ? `${count(price - props.coins)} more needed` : "Just trying it on";
    };

    /** Brings what the player saves up for into view. */
    const goToWish = (id: ItemId): void => {
        look(itemOf(id).slot);
        setTried(id);
        rack.querySelector("[data-wish]")?.scrollIntoView({ block: "nearest" });
    };

    const Deal = (deal: { id: ItemId }) => (
        <Switch>
            <Match when={isOn(deal.id)}>
                {/* There is always a headband and a color of the keys. */}
                <Show when={FIRST_WORN[slot()] === null}>
                    <Button kind="main" onClick={() => wear(null)}>
                        {isForRho() ? "Take off" : "Stop using"}
                    </Button>
                </Show>
            </Match>
            <Match when={isOwn(deal.id)}>
                <Button kind="main" onClick={() => wear(deal.id)}>
                    {isForRho() ? "Put on" : "Use it"}
                </Button>
            </Match>
            <Match when={canPay(deal.id)}>
                <Button
                    kind="main"
                    aria-label={`Buy ${ITEM_NAMES[deal.id]} for ${count(priceOf(deal.id))} decimals`}
                    onClick={() => setBuying(deal.id)}
                >
                    <span class={styles.price}>
                        <CoinIcon />
                        {count(priceOf(deal.id))}
                    </span>
                </Button>
            </Match>
            <Match when={priceOf(deal.id) > 0}>
                <Button
                    kind="second"
                    aria-pressed={wish() === deal.id}
                    onClick={() => {
                        props.onWish(wish() === deal.id ? null : deal.id);
                        feedback("key");
                    }}
                >
                    {wish() === deal.id ? "Stop saving" : "Save for it"}
                </Button>
            </Match>
        </Switch>
    );

    return (
        <>
            <PageHead
                title="Wardrobe"
                onBack={props.onBack}
                button={
                    <Show when={wish()}>
                        {(id) => (
                            <Wish
                                item={id()}
                                coins={props.coins}
                                ready={canPay(id())}
                                onOpen={() => goToWish(id())}
                            />
                        )}
                    </Show>
                }
            />
            <main class={styles.wardrobe}>
                <div ref={stage} class={styles.stage}>
                    <Show
                        when={!isForRho()}
                        fallback={<Rho mood={mood()} worn={{ ...props.worn, ...tries() }} />}
                    >
                        <div class={styles.inUse} data-kind={slot()}>
                            <InUse slot={slot()} worn={{ ...props.worn, ...tries() }} />
                        </div>
                    </Show>
                </div>
                <div class={styles.kinds}>
                    <Segments
                        title="Whose things"
                        bare
                        options={ROOMS}
                        name={(id) => ROOM_NAMES[id]}
                        picked={isForRho() ? "rho" : "app"}
                        onPick={(room) => look(KINDS[room][0] ?? "head")}
                    />
                    <Segments
                        title="What to change"
                        bare
                        kind="plain"
                        options={KINDS[isForRho() ? "rho" : "app"]}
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
                                data-wish={wish() === id || undefined}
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
                                                    <Show when={isOpen(id)} fallback={<LockIcon />}>
                                                        <CoinIcon />
                                                    </Show>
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
                                        <b>{isForRho() ? "Nothing on" : "The plain one"}</b>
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
