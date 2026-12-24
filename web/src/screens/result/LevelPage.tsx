import {
    fillsBetween,
    gemFor,
    type Level,
    type LevelPay,
    levelPay,
    type PiDigits,
    type Tier,
} from "@spidrun/core";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";

import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
import { comeIn, EASE_OUT, isCalm } from "../../lib/motion";
import { chestName } from "../../lib/rewardWords";
import { startShow } from "../../lib/show";
import { part, settle, smooth } from "../../lib/timeline";
import { ChestArt } from "../../ui/chestArt";
import { Gem } from "../../ui/Gem";
import { gemColor } from "../../ui/gemArt";
import { CoinIcon } from "../../ui/icons";
import { onPageKey } from "../../ui/onKey";
import { Actions } from "./Actions";
import { type Aura, aura } from "./aura";
import type { ResultProps } from "./endings";
import { type Flood, flood, type Rank } from "./flood";
import styles from "./LevelPage.module.scss";

/** With more levels than this at once each one goes by quickly. */
const FEW = 2;
/** All the quick ones together, in ms. */
const QUICK = 5000;
/** How long a level is looked at before the next bar fills, by its rank. */
const HOLD = [900, 1500, 2100, 2600] as const;
/** What a level brings on its way from the gem to its place. */
const FLIGHT = 620;
/** Circles of digits around the gem, and how many a level of any rank lights up. */
const CIRCLES = { usual: 2, big: 6 } as const;

const rankOf = (level: number): Rank | 0 =>
    level % 1000 === 0 ? 3 : level % 100 === 0 ? 2 : level % 10 === 0 ? 1 : 0;

/** Picks up speed and keeps it, for a bar that is about to be full. */
const speedUp = (k: number): number => k * k * (2.3 - 1.3 * k);

const NOTHING: LevelPay = { coins: 0, chests: [] };
const both = (a: LevelPay, b: LevelPay): LevelPay => ({
    coins: a.coins + b.coins,
    chests: [...a.chests, ...b.chests],
});
const chestsIn = ({ chests }: LevelPay, tier: Tier): number => chests.filter((one) => one === tier).length;

/**
 * The XP a session earned. The level changes at the moment its bar is full, as often as it takes, and what each level
 * brings comes out of the gem. Every level has the same moment, only more of it for a tenth, a hundredth and a
 * thousandth. Everything is saved already, so hurrying or closing it changes nothing.
 */
export function LevelPage(
    props: Omit<ResultProps, "outcome"> & {
        outcome: Record<"before" | "after", { level: Level }>;
        pi: PiDigits;
        /** Its XP was doubled. */
        doubled?: boolean;
        /** Only the moment of a level that was reached before. */
        again?: boolean;
    },
) {
    const { before, after } = props.outcome;
    const fills = fillsBetween(before.level, after.level);
    const reached = Array.from(
        { length: after.level.level - before.level.level },
        (_, i) => before.level.level + i + 1,
    );
    /** All that these levels bring. Each thing has its place from the start, so nothing moves when it gets there. */
    const whole = reached.map(levelPay).reduce(both, NOTHING);
    const show = startShow();
    const [level, setLevel] = createSignal(before.level.level);
    /** What is in the bar, and what was added so far. */
    const [bar, setBar] = createSignal({ into: before.level.into, needs: before.level.needs, given: 0 });
    const [phase, setPhase] = createSignal<"rest" | "charge" | "up">("rest");
    const [rank, setRank] = createSignal<Rank | 0>(0);
    const [color, setColor] = createSignal("");
    const [charge, setCharge] = createSignal(0);
    const [got, setGot] = createSignal(NOTHING);
    const [ready, setReady] = createSignal(false);
    let page!: HTMLElement;
    let around!: HTMLDivElement;
    let prop!: HTMLDivElement;
    let light!: HTMLSpanElement;
    let title!: HTMLHeadingElement;
    let spent!: HTMLElement;
    let content!: HTMLDivElement;
    let gifts: HTMLDivElement | undefined;
    let sea!: HTMLCanvasElement;
    let back: Aura | undefined;
    let tide: Flood | undefined;

    /** The page around the gem takes part in a larger level. */
    const rise = (next: Rank | 0): void => {
        setRank(next);

        if (next !== 0) {
            tide?.spread(next, color());
        } else {
            tide?.leave();
        }
    };

    /** The gem turns to light while it is drawn together. */
    const glow = (k: number): void => {
        light.style.opacity = String(0.92 * k ** 2.6);
        prop.style.transform = `scale(${1 - 0.1 * smooth(k)})`;
    };

    /** The light takes the new shape, and the color comes back. */
    const change = (next: number): void => {
        setLevel(next);
        light.style.opacity = "0";
        prop.style.transform = "";

        if (show.isFast) {
            return;
        }

        light.animate({ opacity: [1, 0.6, 0], offset: [0, 0.2, 1] }, { duration: 900, easing: "ease-out" });
        prop.animate(
            [
                { transform: "scale(0.9)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
                { transform: `scale(${1.09 + 0.03 * rankOf(next)})`, offset: 0.38, easing: "ease-in-out" },
                { transform: "scale(0.99)", offset: 0.74, easing: "ease-in-out" },
                { transform: "none" },
            ],
            { duration: 1000 },
        );
        title.animate(
            [{ transform: "none" }, { transform: "scale(1.1)", offset: 0.35 }, { transform: "none" }],
            { duration: 420, easing: "ease-out" },
        );
        // The full bar lets go of its light instead of snapping back to empty.
        spent.animate({ opacity: [1, 0] }, { duration: 520, easing: "ease-out" });
        back?.burst(color());
        feedback("level");
    };

    /** One thing flies out of the gem in a bow to its place among what these levels brought. */
    const fly = async (tile: Element, delay: number): Promise<void> => {
        const art = tile.querySelector("svg");

        if (!art) {
            return;
        }

        const [to, from] = [art.getBoundingClientRect(), prop.getBoundingClientRect()];
        const [x, y] = [
            from.left + from.width / 2 - to.left - to.width / 2,
            from.top + from.height / 2 - to.top - to.height / 2,
        ];
        const copy = art.cloneNode(true) as SVGElement;
        copy.classList.add(styles.flying ?? "");
        tile.append(copy);
        await copy.animate(
            Array.from({ length: 13 }, (_, i) => {
                const k = i / 12;
                const way = smooth(k);

                return {
                    transform: `translate(${x * (1 - way)}px, ${y * (1 - way) - 46 * Math.sin(Math.PI * k)}px) scale(${0.3 + 0.7 * settle(k)})`,
                    opacity: Math.min(1, 5 * k),
                };
            }),
            { duration: FLIGHT, delay, fill: "both" },
        ).finished;
        copy.remove();
        art.animate(
            [
                { transform: "scale(1.2, 0.84)" },
                { transform: "scale(0.95, 1.07)", offset: 0.5 },
                { transform: "none" },
            ],
            { duration: 300, easing: "ease-out" },
        );
    };

    /** Keeps what is there, and what is about to be, in the middle. */
    const center = (pay: LevelPay): void => {
        if (!gifts || getComputedStyle(gifts).justifyContent !== "center") {
            return;
        }

        const seen = [...gifts.children].filter(
            (tile): tile is HTMLElement =>
                tile instanceof HTMLElement &&
                (tile.dataset.empty === undefined ||
                    tile.dataset.tier === undefined ||
                    pay.chests.some((tier) => tier === tile.dataset.tier)),
        );
        const [first, last] = [seen[0], seen.at(-1)];

        if (first && last) {
            const middle = (first.offsetLeft + last.offsetLeft + last.offsetWidth) / 2;
            gifts.style.transform = `translateX(${gifts.offsetWidth / 2 - middle}px)`;
        }
    };

    /** What a level brings goes to its place, and counts once it is there. */
    const bring = async (pay: LevelPay): Promise<void> => {
        const add = (more: LevelPay): void => {
            setGot((now) => both(now, more));
        };

        if (show.isFast || !gifts) {
            add(pay);
            return;
        }

        center(pay);
        const tiles = [...gifts.children];
        const coins = tiles[0];
        const flights: Promise<void>[] = [];

        if (coins && pay.coins > 0) {
            flights.push(
                fly(coins, 120).then(() => {
                    add({ coins: pay.coins, chests: [] });
                    feedback("coin");
                }),
            );
        }

        for (const [i, tier] of pay.chests.entries()) {
            const tile = tiles.find((one) => one instanceof HTMLElement && one.dataset.tier === tier);

            if (tile) {
                flights.push(
                    fly(tile, 300 + 140 * i).then(() => {
                        add({ coins: 0, chests: [tier] });
                        feedback("claim");
                    }),
                );
            }
        }

        await Promise.all(flights);
    };

    const run = async (): Promise<void> => {
        const flights: Promise<void>[] = [];
        let given = 0;
        await show.rest(420);

        for (const fill of fills) {
            const next = fill.level + 1;
            const added = fill.to - fill.from;
            const isFull = next <= after.level.level;
            const isBrief = reached.length > FEW && next !== after.level.level && rankOf(next) === 0;
            const long = isBrief ? Math.min(900, QUICK / reached.length) : 900 + 1100 * (added / fill.needs);
            const last = isBrief ? long * 0.6 : Math.min(long * 0.8, 1000 + 120 * rankOf(next));
            let isCharging = false;

            await show.move(long, (k) => {
                const now = added * (isFull ? speedUp(k) : settle(k));
                setBar({ into: fill.from + now, needs: fill.needs, given: given + Math.round(now) });
                const near = part(k * long, long - last, last);

                if (isFull && near > 0) {
                    if (!isCharging) {
                        isCharging = true;
                        setColor(gemColor(gemFor(next)));
                        setCharge(last);
                        rise(0);
                        setPhase("charge");
                        back?.gather(last, color());
                    }

                    glow(near);
                }
            });
            given += added;

            if (!isFull) {
                break;
            }

            const { needs } = fills.find(({ level }) => level === next) ?? after.level;
            setBar({ into: 0, needs, given });
            change(next);
            rise(rankOf(next));
            setPhase("up");
            flights.push(bring(levelPay(next)));

            if (rankOf(next) > 1 && !show.isFast) {
                void show.rest(520).then(() => back?.burst(color()));
            }

            await show.rest(isBrief ? 90 : HOLD[rankOf(next)]);
        }

        await Promise.all(flights);
        center(NOTHING);
        await show.rest(200);
        setReady(true);
    };

    onMount(() => {
        tide = flood(sea, prop);
        const isBig = reached.some((one) => rankOf(one) > 0);
        back = aura(
            around,
            props.pi.slice(1, 400),
            prop.clientWidth / 2,
            isBig ? CIRCLES.big : CIRCLES.usual,
        );
        comeIn(content, 0, "translateY(12px)", 340);

        if (!isCalm()) {
            prop.animate(
                { transform: ["scale(0.7)", "none"], opacity: [0, 1] },
                { duration: 420, easing: EASE_OUT },
            );
        }

        void run();
        onCleanup(() => {
            back?.stop();
            tide?.stop();
            show.stop();
        });
    });

    onPageKey((event) => {
        if (!["Enter", " ", "Escape"].includes(event.key)) {
            return;
        }

        if (!ready()) {
            event.preventDefault();
            show.hurry();
        } else if (event.key === "Escape") {
            event.preventDefault();
            props.onDone();
        }
    });

    const left = () => bar().needs - Math.round(bar().into);

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Enter, Space and Escape hurry it too, through onKey.
        <main
            ref={page}
            class={styles.page}
            data-phase={phase()}
            data-rank={phase() === "up" && rank() > 0 ? rank() : undefined}
            data-again={props.again || undefined}
            style={{ "--gem": color() || undefined, "--charge": `${charge()}ms` }}
            onClick={() => show.hurry()}
        >
            <canvas ref={sea} class={styles.flood} />
            <div ref={content} class={styles.content}>
                <div class={styles.stage}>
                    <div class={styles.halo} />
                    <div class={styles.sky} aria-hidden="true">
                        <div ref={around} class={styles.around} />
                    </div>
                    <div class={styles.lift}>
                        <div ref={prop} class={styles.prop}>
                            <Gem level={level()} />
                            <span ref={light} class={styles.light}>
                                <Gem level={level()} />
                            </span>
                        </div>
                    </div>
                </div>
                <div class={styles.words}>
                    <h1 ref={title} data-stat="level">
                        Level {count(level())}
                    </h1>
                    <Show when={!props.again}>
                        <div class={styles.bar} aria-hidden="true">
                            <i
                                style={{ transform: `translateX(${100 * (bar().into / bar().needs - 1)}%)` }}
                            />
                            <i ref={spent} class={styles.spent} />
                        </div>
                        <p>
                            <b data-stat="xp">
                                +{count(bar().given)} XP{props.doubled ? ", doubled" : ""}
                            </b>
                            <span>
                                {count(left())} to level {count(level() + 1)}
                            </span>
                        </p>
                    </Show>
                    <Show when={whole.coins > 0}>
                        <div ref={gifts} class={styles.gifts}>
                            <div data-empty={got().coins === 0 || undefined}>
                                <CoinIcon />
                                <b data-full={`+${count(whole.coins)}`}>
                                    <span>+{count(got().coins)}</span>
                                </b>
                            </div>
                            <For each={[...new Set(whole.chests)]}>
                                {(tier) => (
                                    <div
                                        data-tier={tier}
                                        data-empty={chestsIn(got(), tier) === 0 || undefined}
                                    >
                                        <ChestArt tier={tier} />
                                        <b data-full={chestName(tier, chestsIn(whole, tier))}>
                                            <span>{chestName(tier, chestsIn(got(), tier))}</span>
                                        </b>
                                    </div>
                                )}
                            </For>
                        </div>
                    </Show>
                </div>
            </div>
            <Actions
                {...props}
                actions={props.again ? [{ label: "Close" }] : props.actions}
                ready={ready()}
            />
        </main>
    );
}
