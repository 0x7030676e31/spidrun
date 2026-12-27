import { FIRST_WORN, type ItemId, itemOf, type Slot, type Worn } from "@spidrun/core";
import { For, type JSX, Match, onMount, Show, Switch, useContext } from "solid-js";

import { Rho, Wearing } from "../../ui/Rho";
import { Glyphs } from "../../ui/shop/Glyphs";
import { keyColors, oneKey } from "../../ui/shop/keyLooks";
import { sceneryOf } from "../../ui/shop/pathLooks";
import { groundOf, plateIn, plateOn, shareInk, shareLook, skyOf } from "../../ui/shop/shareLooks";
import { drawingOf } from "../../ui/wearArt";
import { ChunkFace } from "../learn/Node";
import styles from "./WearArt.module.scss";

/** Everything else is something in the app. */
export const ON_RHO: ReadonlySet<Slot> = new Set<Slot>(["head", "eyes", "neck", "paw", "band"]);

/** Where the stones are in the small view of a path. */
const STONES = [
    [54, 16],
    [66, 38],
    [54, 60],
] as const;

/** A few keys. How large they are follows from the width of what is around them. */
export function KeysArt(props: { item: ItemId | null; shape: ItemId | null; rows: 2 | 3 }) {
    return (
        <span
            class={styles.keys}
            style={keyColors(props.item)}
            data-shape={props.shape ?? undefined}
            aria-hidden="true"
        >
            <For each={Array.from({ length: props.rows * 3 }, (_, i) => i)}>
                {(i) => <i style={oneKey(props.item, i)}>{i + 1}</i>}
            </For>
        </span>
    );
}

/** A small shared picture: what stands on its panel, and the words on it. */
export function ShareArt(props: { item: ItemId | null; children?: JSX.Element; words: JSX.Element }) {
    const colors = () => {
        const ink = shareInk(props.item);
        const look = shareLook(props.item);
        const plate = look && plateOn(look);

        if (ink) {
            const ground = groundOf(ink);
            const { face, edge, low } = plateIn(ink, ground);

            return { "--sky": skyOf(ink, ground), "--face": face, "--edge": edge, "--low": low };
        }

        return look && plate
            ? {
                  "--picture": `url(${look.file})`,
                  "--ink": look.ink,
                  "--face": plate.face,
                  "--edge": plate.edge,
                  "--low": plate.low,
                  "--lower": look.land || look.endsAtPlate ? "42%" : "0%",
                  "--land": look.land,
              }
            : {};
    };

    return (
        <span class={styles.share} style={colors()} aria-hidden="true">
            <span class={styles.stage}>{props.children}</span>
            <span class={styles.words}>{props.words}</span>
        </span>
    );
}

/** Black all over. Without Rho behind them they need an edge to be seen on a dark page. */
const BLACK: ReadonlySet<ItemId> = new Set<ItemId>(["shades", "pixel"]);

/** Something Rho wears, by itself and as large as there is room. */
function Alone(props: { drawing: string; isBlack: boolean }) {
    let all!: SVGSVGElement;
    let thing!: SVGGElement;

    onMount(() => {
        const { x, y, width, height } = thing.getBBox();
        all.setAttribute("viewBox", `${x - 2} ${y - 2} ${width + 4} ${height + 4}`);
    });

    return (
        <svg
            ref={all}
            class={styles.alone}
            viewBox="0 0 120 120"
            data-black={props.isBlack || undefined}
            aria-hidden="true"
        >
            <g ref={thing} innerHTML={props.drawing} />
        </svg>
    );
}

/** One thing from the wardrobe as a reward: without Rho, when it can be drawn without him. */
export const RewardArt = (props: { item: ItemId }) => (
    <Show when={drawingOf(props.item)} fallback={<WearArt item={props.item} />}>
        {(drawing) => <Alone drawing={drawing()} isBlack={BLACK.has(props.item)} />}
    </Show>
);

/** One thing from the wardrobe: on Rho, with nothing else on, or as a small piece of the app. */
export function WearArt(props: { item: ItemId }) {
    const wearing = useContext(Wearing);
    const slot = () => itemOf(props.item).slot;

    return (
        <Switch fallback={<Rho mood="happy" worn={{ ...FIRST_WORN, [slot()]: props.item }} />}>
            <Match when={slot() === "keys"}>
                <KeysArt item={props.item} shape={wearing().shape} rows={2} />
            </Match>
            <Match when={slot() === "shape"}>
                <KeysArt item={wearing().keys} shape={props.item} rows={2} />
            </Match>
            <Match when={slot() === "digits"}>
                <span class={styles.digits}>
                    <Glyphs look={props.item} digits="314" />
                </span>
            </Match>
            <Match when={slot() === "path"}>
                <span class={styles.view} style={sceneryOf(props.item)} aria-hidden="true">
                    <svg viewBox="0 0 120 80" aria-hidden="true">
                        <For each={STONES}>
                            {([x, y]) => (
                                <>
                                    <ellipse cx={x} cy={y + 3.5} rx="9" ry="6.5" fill="#3f9400" />
                                    <ellipse cx={x} cy={y} rx="9" ry="6.5" fill="#58cc02" />
                                </>
                            )}
                        </For>
                    </svg>
                </span>
            </Match>
            <Match when={slot() === "share"}>
                <ShareArt item={props.item} words="π" />
            </Match>
        </Switch>
    );
}

/** Something of the app with everything that is picked for it. */
export function InUse(props: { slot: Slot; worn: Worn; picture: ItemId | null }) {
    return (
        <Switch>
            <Match when={props.slot === "keys" || props.slot === "shape"}>
                <KeysArt item={props.worn.keys} shape={props.worn.shape} rows={3} />
            </Match>
            <Match when={props.slot === "digits"}>
                <span class={styles.lines} aria-hidden="true">
                    <For each={["14159", "26535"]}>
                        {(digits) => (
                            <Show when={props.worn.digits} fallback={<b>{digits}</b>}>
                                {(look) => <Glyphs look={look()} digits={digits} />}
                            </Show>
                        )}
                    </For>
                </span>
            </Match>
            <Match when={props.slot === "path"}>
                <span class={styles.scenery} style={sceneryOf(props.worn.path)} data-large="">
                    <ChunkFace chunk={12} medal="gold" state="done" />
                    <ChunkFace chunk={13} medal="silver" state="done" />
                </span>
            </Match>
            <Match when={props.slot === "share"}>
                <ShareArt
                    item={props.picture}
                    words={
                        <>
                            <b>1,612</b>
                            <small>digits of pi</small>
                        </>
                    }
                >
                    <Rho mood="proud" worn={props.worn} />
                </ShareArt>
            </Match>
        </Switch>
    );
}
