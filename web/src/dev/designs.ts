import { createSignal, type Signal } from "solid-js";

/** Moments with more than one version, the one that ships first. Once one is picked, the others and their entry go. */
export const DESIGNS = {
    ready: {
        name: "Ready for the perfect pass",
        options: {
            lit: "Lit up",
            stack: "Four plates",
            rim: "Empty rim",
            digits: "Circle of digits",
            ring: "Ring, as before",
        },
    },
    gifts: {
        name: "What a level brings",
        options: {
            pocket: "Into your pocket",
            road: "Road of levels",
            heap: "Heap at the gem",
            button: "On the button",
            line: "Small line, as before",
        },
    },
    sync: {
        name: "Not in the account yet",
        options: { face: "On the portrait", line: "Line under the top bar" },
    },
} as const;

export type DesignId = keyof typeof DESIGNS;
export type OptionOf<Id extends DesignId> = keyof (typeof DESIGNS)[Id]["options"] & string;

const keyOf = (id: DesignId): string => `spidrun:dev:design:${id}`;
const signals = new Map<DesignId, Signal<string>>();

function signalOf(id: DesignId): Signal<string> {
    const { options } = DESIGNS[id];
    const kept = localStorage.getItem(keyOf(id)) ?? "";
    const known = signals.get(id) ?? createSignal(kept in options ? kept : (Object.keys(options)[0] ?? ""));
    signals.set(id, known);

    return known;
}

export const designOf = <Id extends DesignId>(id: Id): OptionOf<Id> => signalOf(id)[0]() as OptionOf<Id>;

export function isDesign<Id extends DesignId>(id: Id, option: OptionOf<Id>): boolean {
    return designOf(id) === option;
}

export function pickDesign(id: DesignId, option: string): void {
    localStorage.setItem(keyOf(id), option);
    signalOf(id)[1](option);
}
