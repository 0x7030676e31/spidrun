import { FIRST_WORN, ITEMS, MEDALS, TIERS, type Worn } from "@spidrun/core";
import { For, type JSX } from "solid-js";

import { heatOf } from "../lib/heat";
import { CheckpointFace, ChunkFace } from "../screens/learn/Node";
import { GitHubMark, GoogleMark } from "../ui/brands";
import { ChestArt } from "../ui/chestArt";
import { Flag } from "../ui/Flag";
import { Gem } from "../ui/Gem";
import * as icons from "../ui/icons";
import { Medal } from "../ui/Medal";
import { Rho } from "../ui/Rho";
import { BoostArt, FreezeArt } from "../ui/rewardArt";
import type { RhoMood } from "../ui/rhoArt";
import styles from "./Drawings.module.scss";

const MOODS: readonly RhoMood[] = [
    "happy",
    "waving",
    "running",
    "cheer",
    "proud",
    "thinking",
    "sleepy",
    "angry",
];
const WORN: readonly Worn[] = ITEMS.filter(({ slot }) => slot !== "keys").map(({ id, slot }) => ({
    ...FIRST_WORN,
    [slot]: id,
}));
const { FlameIcon, CoinIcon, TrophyIcon, ...plain } = icons;

/** Every drawing in a size it has in the app, one group in a row. */
export function Drawings() {
    const Row = (props: { size: number; children: JSX.Element }) => (
        <div class={styles.row} style={{ "--size": `${props.size}px` }}>
            {props.children}
        </div>
    );
    const Rewards = () => (
        <>
            <For each={TIERS}>{(tier) => <ChestArt tier={tier} />}</For>
            <FreezeArt />
            <For each={["xp15", "xp30", "coin15", "coin30"] as const}>
                {(boost) => <BoostArt boost={boost} />}
            </For>
            <CoinIcon />
            <TrophyIcon won />
            <TrophyIcon />
            <For each={MEDALS}>{({ id }) => <Medal medal={id} />}</For>
        </>
    );
    const Flames = () => (
        <>
            <For each={[1, 7, 30, 100, 365, 1000]}>{(days) => <FlameIcon lit={heatOf(days).icon} />}</For>
            <FlameIcon lit={null} />
        </>
    );

    return (
        <div class={styles.sheet}>
            <Row size={100}>
                <For each={MOODS}>{(mood) => <Rho mood={mood} worn={FIRST_WORN} />}</For>
            </Row>
            <Row size={100}>
                <For each={WORN}>{(worn) => <Rho mood="happy" worn={worn} />}</For>
            </Row>
            <Row size={36}>
                <For each={WORN}>{(worn) => <Rho mood="happy" worn={worn} />}</For>
            </Row>
            <Row size={96}>
                <Rewards />
            </Row>
            <Row size={40}>
                <Rewards />
            </Row>
            <Row size={64}>
                <Flames />
            </Row>
            <Row size={24}>
                <Flames />
            </Row>
            <Row size={64}>
                <For each={[1, 5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 150, 200]}>
                    {(level) => <Gem level={level} />}
                </For>
            </Row>
            <Row size={34}>
                <Flag />
                <GoogleMark />
                <GitHubMark />
                <For each={Object.values(plain)}>{(Icon) => <Icon />}</For>
            </Row>
            <Row size={20}>
                <For each={Object.values(plain)}>{(Icon) => <Icon />}</For>
            </Row>
            <Row size={80}>
                <For each={["done", "now", "locked"] as const}>
                    {(state) => (
                        <>
                            <ChunkFace state={state} chunk={18} />
                            <CheckpointFace state={state} index={1} />
                        </>
                    )}
                </For>
            </Row>
        </div>
    );
}
