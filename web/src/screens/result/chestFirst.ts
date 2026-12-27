import type { Chest } from "@spidrun/core";
import { createSignal } from "solid-js";

import { whenChanged } from "../../lib/whenChanged";
import type { Action, ResultProps } from "./endings";

/** What a page needs to have its chest opened in front of it. */
export interface ChestProps {
    /** Those that aren't opened yet. */
    chests: readonly Chest[];
    onChests: (chests: readonly Chest[]) => void;
    /** One is being opened in front of the page. */
    opening: boolean;
}

const OPEN: readonly Action[] = [{ label: "Open the chest" }];

/** The way on from a page that brings `chest`: that is opened first, and once it was there is nothing left to do here. */
export function chestFirst(props: ResultProps & ChestProps, chest: Chest) {
    const [asked, setAsked] = createSignal(false);
    const waits = () => props.chests.some(({ id }) => id === chest.id);

    whenChanged(
        () => props.opening,
        (isOpening) => {
            if (!isOpening && asked() && !waits()) {
                props.onDone();
            }
        },
    );

    return {
        actions: () => (waits() && !asked() ? OPEN : props.actions),

        goOn(): void {
            if (waits() && !asked()) {
                setAsked(true);
                props.onChests([chest]);
            } else {
                props.onDone();
            }
        },
    };
}
