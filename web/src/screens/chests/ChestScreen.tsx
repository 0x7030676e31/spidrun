import { type Chest, type PiDigits, type Roll, TAPS, type Tier, tierAfter } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";

import type { Reply } from "../../account/account";
import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, EASE_OUT, isCalm, wait } from "../../lib/motion";
import { chestName } from "../../lib/rewardWords";
import { Button } from "../../ui/Button";
import { onKey } from "../../ui/onKey";
import { openModal } from "../../ui/openModal";
import { type Aura, aura } from "../result/aura";
import styles from "./ChestScreen.module.scss";
import { LootTiles } from "./LootTiles";
import { CHEST_LIGHT } from "./looks";
import { type Loot, lootIn } from "./loot";
import { type ChestScene, COINS_AFTER, chestScene } from "./scene";

/** The better the chest, the more coins fly out of it. */
const COINS_SHOWN: Record<Tier, number> = { plain: 10, silver: 14, gold: 18, prism: 24, crown: 32 };
/** The account usually answers sooner than this, in ms. */
const PATIENCE = 900;
/** The chest is seen shaking from the last tap before it opens, and longer when that tap made it better. */
const LAST_TAP = 420;
const LAST_TURN = 700;
const AROUND = 92;

interface ChestScreenProps {
    chest: Chest;
    /** Taps it already had. */
    taps: number;
    /** What the chest before it ended as, when it follows on the same screen. */
    after: Tier | null;
    /** Chests of the same kind that wait too, this one left out. */
    others: number;
    freezes: number;
    pi: PiDigits;
    going: boolean;
    onOpen: (chest: Chest) => { roll: Roll; reply: Promise<Reply> };
    onTapped: (chest: Chest, taps: number) => void;
    /** Opens this one and the others at once. */
    onAll: () => void;
    onNext: (after: Tier) => void;
    onDone: () => void;
}

const FAILED: Record<Exclude<Reply, "done">, string> = {
    away: "No connection, so it stays shut for now. It waits in your inventory.",
    gone: "This one was opened on another device.",
};

/**
 * Three taps, each of which can make the chest one better, and the third opens it. What is inside is settled at the first
 * tap, so leaving halfway changes nothing.
 */
export function ChestScreen(props: ChestScreenProps) {
    const { chest } = props;
    let held = props.taps > 0 ? props.onOpen(chest) : null;
    const [taps, setTaps] = createSignal(props.taps);
    const [tier, setTier] = createSignal(held ? tierAfter(chest.tier, held.roll, props.taps) : chest.tier);
    const [isBetter, setBetter] = createSignal(false);
    const [phase, setPhase] = createSignal<"shut" | "waiting" | "open" | "failed">("shut");
    const [trouble, setTrouble] = createSignal("");
    const [loot, setLoot] = createSignal<Loot[]>([]);
    const [ready, setReady] = createSignal(false);
    let dialog!: HTMLDialogElement;
    let stage!: HTMLDivElement;
    let around!: HTMLDivElement;
    let prop!: HTMLButtonElement;
    let canvas!: HTMLCanvasElement;
    let title!: HTMLHeadingElement;
    let tell!: HTMLDivElement;
    let pips!: HTMLDivElement;
    let foot!: HTMLDivElement;
    let scene: ChestScene | undefined;
    let back: Aura | undefined;
    let isTouched = false;
    let isLeaving = false;

    const paint = (of: Tier): void => {
        const { color, shine, night } = CHEST_LIGHT[of];
        dialog.style.setProperty("--light", color);
        dialog.style.setProperty("--shine", shine);
        dialog.style.setProperty("--night", night);
    };

    /** The color of another chest runs out from behind it over the whole screen. */
    const flood = async (to: Tier): Promise<void> => {
        if (isCalm()) {
            paint(to);
            return;
        }

        const box = prop.getBoundingClientRect();
        const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
        const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) / 96;
        const spread = document.createElement("i");
        spread.className = styles.flood ?? "";
        spread.style.cssText = `left:${x - 100}px;top:${y - 100}px;--light:${CHEST_LIGHT[to].color};--night:${CHEST_LIGHT[to].night}`;
        stage.before(spread);
        await spread.animate([{ transform: "scale(0.6)" }, { transform: `scale(${far})` }], {
            duration: 520,
            easing: "cubic-bezier(0.2, 0.6, 0.3, 1)",
            fill: "forwards",
        }).finished;

        // Another one may have started in the meantime.
        if (tier() === to) {
            paint(to);
            await spread.animate({ opacity: [1, 0] }, { duration: 200, fill: "forwards" }).finished;
        }

        spread.remove();
    };

    const fail = (reply: Exclude<Reply, "done">): void => {
        props.onTapped(chest, 0);
        setTrouble(FAILED[reply]);
        setPhase("failed");
        setBetter(false);

        if (tier() !== chest.tier) {
            setTier(chest.tier);
            scene?.turn(chest.tier);
            void flood(chest.tier);
        }
    };

    /** One extra comes up out of the light, is seen for a moment, and goes to its place among the rewards. */
    const present = async (tile: Element): Promise<void> => {
        const art = tile.querySelector<HTMLElement>("[data-art]");

        if (!art || !scene) {
            return;
        }

        const at = art.getBoundingClientRect();
        const box = prop.getBoundingClientRect();
        const middle = [at.left + at.width / 2, at.top + at.height / 2] as const;
        const [mouthX, mouthY] = scene.mouth();
        const size = Math.min(2, box.width / 110);
        const high = [box.left + box.width / 2 - middle[0], box.top + box.height * 0.12 - middle[1]] as const;
        const put = (x: number, y: number, scale: number): string =>
            `translate(${x}px, ${y}px) scale(${scale})`;
        const copy = art.cloneNode(true) as HTMLElement;

        copy.classList.add(styles.fly ?? "");
        copy.style.cssText = `left:${at.left}px;top:${at.top}px;width:${at.width}px;height:${at.height}px`;
        dialog.append(copy);
        feedback("claim");
        await copy.animate(
            [
                { transform: put(mouthX - middle[0], mouthY - middle[1], 0.2), opacity: 0 },
                { opacity: 1, offset: 0.3 },
                { transform: put(high[0], high[1] - 8, size * 1.08), offset: 0.75 },
                { transform: put(high[0], high[1], size) },
            ],
            { duration: 440, easing: EASE_OUT, fill: "forwards" },
        ).finished;
        await wait(420);
        await copy.animate(
            [
                { transform: put(high[0], high[1], size), easing: "cubic-bezier(0.5, 0, 0.7, 0.4)" },
                {
                    transform: put(high[0] * 0.45, high[1] * 0.45, (size + 1) / 2 + 0.05),
                    offset: 0.55,
                    easing: "cubic-bezier(0.3, 0.6, 0.4, 1)",
                },
                { transform: "none" },
            ],
            { duration: 420, fill: "forwards" },
        ).finished;

        tile.removeAttribute("data-hidden");
        copy.remove();
        art.animate(
            [
                { transform: "scale(1.14, 0.9)" },
                { transform: "scale(0.97, 1.04)", offset: 0.5 },
                { transform: "none" },
            ],
            { duration: 260, easing: "ease-out" },
        );

        for (const words of tile.querySelectorAll("b, small")) {
            comeIn(words, 0, "translateY(5px)", 200);
        }
    };

    /** The coins fly to their tile, and its number runs after them. */
    const pour = async (tile: Element, coins: number): Promise<void> => {
        const art = tile.querySelector("[data-art]");
        const number = tile.querySelector("b");

        if (!scene || !art || !number) {
            return;
        }

        const many = COINS_SHOWN[tier()];
        let landed = 0;
        let value = 0;
        // As wide as it will get, so nothing around it moves.
        number.style.minWidth = `${number.offsetWidth}px`;

        const counted = new Promise<void>((resolve) => {
            const frame = (): void => {
                const goal = (coins * landed) / many;
                value = goal - value < 0.6 ? goal : value + (goal - value) * 0.22;
                number.textContent = `+${count(Math.round(value))}`;

                if (value < coins && number.isConnected) {
                    requestAnimationFrame(frame);
                } else {
                    resolve();
                }
            };

            frame();
        });

        await scene.open(
            many,
            () => {
                const to = art.getBoundingClientRect();

                return [to.left + to.width / 2, to.top + to.height / 2];
            },
            () => {
                landed++;
                art.animate([{ transform: "scale(1.16)" }, { transform: "none" }], {
                    duration: 180,
                    easing: "ease-out",
                });

                if (landed % 3 === 1) {
                    feedback("coin");
                }
            },
        );
        await counted;
    };

    /** The coins first, then anything more. */
    const open = async (roll: Roll): Promise<void> => {
        props.onTapped(chest, TAPS);
        setBetter(false);
        setLoot(lootIn(roll));
        setPhase("open");
        feedback("open");
        const [first, ...rest] = tell.querySelectorAll("li");

        if (isCalm() || !first) {
            await scene?.open(
                0,
                () => [0, 0],
                () => {},
            );
        } else {
            for (const tile of rest) {
                tile.setAttribute("data-hidden", "");
            }

            comeIn(first, COINS_AFTER, "scale(0.7)", 260);
            back?.burst(CHEST_LIGHT[tier()].shine);
            await pour(first, roll.coins);

            for (const tile of rest) {
                await present(tile);
            }
        }

        if (!dialog.isConnected) {
            return;
        }

        setReady(true);
        comeIn(foot, 0, "translateY(10px)", 240);
        foot.querySelector("button")?.focus({ preventScroll: true });
    };

    /** After the last tap: opens once the account has said that it is this device's to open. */
    const finish = async (
        { roll, reply }: { roll: Roll; reply: Promise<Reply> },
        ms: number,
    ): Promise<void> => {
        setPhase("waiting");
        const slow = setTimeout(() => setTrouble("One moment…"), PATIENCE);
        const [answer] = await Promise.all([reply, wait(ms)]);
        clearTimeout(slow);

        if (answer === "done" && dialog.isConnected) {
            setTrouble("");
            await open(roll);
        }
    };

    /** Counts when the finger comes down, and never waits for the tap before it. */
    const tap = (): void => {
        if (phase() !== "shut" || props.going) {
            return;
        }

        if (!held) {
            held = props.onOpen(chest);
            void held.reply.then((reply) => {
                if (reply !== "done" && dialog.isConnected) {
                    fail(reply);
                }
            });
        }

        const before = taps();
        const turns = held.roll.ups[before] === true;
        setTaps(before + 1);
        setBetter(turns);

        if (before + 1 < TAPS) {
            props.onTapped(chest, before + 1);
        }

        if (turns) {
            const next = tierAfter(chest.tier, held.roll, before + 1);
            setTier(next);
            scene?.better(next);
            void flood(next);
        }

        feedback(turns ? "better" : "knock");
        scene?.tap(before);

        if (!isCalm()) {
            pips.children[before]?.animate(
                [{ transform: "scale(0.4)" }, { transform: "scale(1.4)" }, { transform: "none" }],
                { duration: 300, easing: "ease-out" },
            );

            if (turns) {
                title.animate(
                    [
                        { transform: "scale(0.8)" },
                        { transform: "scale(1.1)", offset: 0.45 },
                        { transform: "none" },
                    ],
                    { duration: 340, easing: "ease-out" },
                );
            }
        }

        if (before + 1 === TAPS) {
            void finish(held, turns ? LAST_TURN : LAST_TAP);
        }
    };

    const goOn = async (): Promise<void> => {
        if (isLeaving) {
            return;
        }

        if (phase() !== "open" || props.others === 0) {
            props.onDone();
            return;
        }

        isLeaving = true;

        if (!isCalm()) {
            for (const part of [title, tell, foot]) {
                part.animate(
                    [
                        { opacity: 1, transform: "none" },
                        { opacity: 0, transform: "translateX(-24px)" },
                    ],
                    { duration: 200, easing: "ease-in", fill: "forwards" },
                );
            }
        }

        await scene?.leave();
        props.onNext(tier());
    };

    onMount(() => {
        paint(props.after ?? tier());
        openModal(dialog);
        scene = chestScene(canvas, prop, tier(), props.after !== null);
        back = aura(around, props.pi.slice(1, 400), AROUND, 3);
        prop.focus({ preventScroll: true });

        if (props.after !== null) {
            for (const part of [title, tell, foot]) {
                comeIn(part, 0, "translateX(24px)", 260);
            }

            if (props.after !== tier()) {
                void flood(tier());
            }
        }

        onCleanup(() => {
            scene?.stop();
            back?.stop();
        });
    });

    onKey((event) => {
        if (event.key === "Escape" && !props.going) {
            event.preventDefault();
            props.onDone();
        }
    });

    const hint = (): string =>
        trouble() ||
        (taps() >= TAPS - 1
            ? "One more tap."
            : taps() > 0
              ? "Two more taps."
              : chest.tier === "crown"
                ? "Tap it three times to open it."
                : "Tap it three times. Any tap can make it better.");

    return (
        <dialog
            ref={dialog}
            class={styles.screen}
            data-open={phase() === "open" || undefined}
            data-follows={props.after !== null || undefined}
            data-going={props.going || undefined}
            aria-label={chestName(chest.tier)}
            onCancel={(event) => event.preventDefault()}
        >
            <div
                ref={stage}
                class={styles.stage}
                onPointerDown={(event) => {
                    if (event.button === 0) {
                        event.preventDefault();
                        isTouched = prop.contains(event.target as Node);
                        tap();
                    }
                }}
            >
                <i class={styles.glow} />
                <div ref={around} class={styles.around} aria-hidden="true" />
                <button
                    ref={prop}
                    type="button"
                    class={styles.prop}
                    aria-label={`Tap the chest, ${TAPS - taps()} left`}
                    disabled={phase() !== "shut"}
                    onClick={() => {
                        // A finger already counted when it came down. Keys and screen readers only click.
                        if (!isTouched) {
                            tap();
                        }

                        isTouched = false;
                    }}
                />
            </div>
            <div class={styles.panel}>
                <div class={styles.words} aria-live="polite">
                    <h2 ref={title}>
                        {chestName(tier())}
                        {isBetter() ? "!" : ""}
                    </h2>
                    <div ref={tell}>
                        <Show
                            when={phase() === "open"}
                            fallback={
                                <>
                                    <p>{hint()}</p>
                                    <Show when={phase() !== "failed"}>
                                        <div
                                            ref={pips}
                                            class={styles.pips}
                                            role="img"
                                            aria-label={`${taps()} of ${TAPS} taps`}
                                        >
                                            <For each={Array.from({ length: TAPS }, (_, i) => i)}>
                                                {(i) => <i data-on={i < taps() || undefined} />}
                                            </For>
                                        </div>
                                    </Show>
                                </>
                            }
                        >
                            <LootTiles loot={loot()} freezes={props.freezes} />
                        </Show>
                    </div>
                </div>
                <div ref={foot} class={styles.foot}>
                    <Show when={ready() || phase() === "failed"}>
                        <Button kind="main" onClick={() => void goOn()}>
                            {ready() && props.others > 0 ? "Open the next one" : "Continue"}
                        </Button>
                        <Show when={ready() && props.others > 0}>
                            <Button kind="quiet" onClick={() => props.onDone()}>
                                Done
                            </Button>
                        </Show>
                    </Show>
                    <Show
                        when={
                            phase() === "shut" && taps() === 0 && props.others > 0 && chest.tier !== "crown"
                        }
                    >
                        <Button kind="quiet" onClick={() => props.onAll()}>
                            Open all {count(props.others + 1)}
                        </Button>
                    </Show>
                </div>
            </div>
            <canvas ref={canvas} class={styles.canvas} />
        </dialog>
    );
}
