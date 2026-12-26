import { type Chest, claimedChests, type Entry, ledgerOf } from "@spidrun/core";
import { onCleanup, onMount, Show } from "solid-js";

import { linger } from "../../lib/linger";
import { comeIn } from "../../lib/motion";
import { chestCount } from "../../lib/rewardWords";
import { Button } from "../../ui/Button";
import { burst } from "../../ui/burst";
import { Rho } from "../../ui/Rho";
import { Sheet } from "../../ui/Sheet";
import { LootTiles } from "../chests/LootTiles";
import { lootOfAll } from "../chests/loot";
import styles from "./CollectedSheet.module.scss";

interface CollectedSheetProps {
    /** What was just claimed. */
    entries: readonly Entry[] | null;
    /** All that wait to be opened. */
    chests: readonly Chest[];
    onChests: (chests: readonly Chest[]) => void;
    onWardrobe: () => void;
    onClose: () => void;
}

/** What was just collected, added up, and what can be done with it. */
export function CollectedSheet(props: CollectedSheetProps) {
    const held = linger(() => props.entries, 170);

    return (
        <Sheet open={props.entries !== null} title="Well earned!" onClose={props.onClose}>
            <Collected {...props} entries={held.shown() ?? []} />
        </Sheet>
    );
}

function Collected(props: CollectedSheetProps & { entries: readonly Entry[] }) {
    let art!: HTMLDivElement;
    let tiles!: HTMLDivElement;
    const loot = () => lootOfAll(props.entries);
    const given = () => {
        const ids = new Set(claimedChests(ledgerOf(props.entries)).map(({ id }) => id));

        return props.chests.filter(({ id }) => ids.has(id));
    };
    /** One is opened with its taps, several as a list. A Crown is only opened by itself, so it waits. */
    const opening = () => (given().length > 1 ? given().filter(({ tier }) => tier !== "crown") : given());
    const hasClothes = () => loot().some(({ kind }) => kind === "wear");

    const goOn = (): void => {
        if (opening().length > 0) {
            props.onChests(opening());
        } else if (hasClothes()) {
            props.onWardrobe();
        } else {
            props.onClose();
        }
    };

    onMount(() => {
        const timer = setTimeout(() => burst(art), 160);
        comeIn(art, 60, "translateY(18px) scale(0.8)", 380);

        for (const [i, tile] of [...tiles.querySelectorAll("li")].entries()) {
            comeIn(tile, 160 + 90 * i, "scale(0.6)", 320);
        }

        onCleanup(() => clearTimeout(timer));
    });

    return (
        <>
            <div ref={art} class={styles.art}>
                <Rho mood="cheer" />
            </div>
            <div ref={tiles} class={styles.tiles}>
                <LootTiles loot={loot()} freezes={0} />
            </div>
            <Button kind="main" onClick={goOn}>
                {opening().length === 1
                    ? "Open the chest"
                    : opening().length > 1
                      ? `Open ${chestCount(opening().length)}`
                      : hasClothes()
                        ? "Go to the wardrobe"
                        : "Continue"}
            </Button>
            <Show when={opening().length > 0 || hasClothes()}>
                <Button kind="quiet" onClick={() => props.onClose()}>
                    Not now
                </Button>
            </Show>
        </>
    );
}
