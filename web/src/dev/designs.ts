import { createSignal, type Signal } from "solid-js";

/** Moments with more than one version, the one that ships first. Once one is picked, the others and their entry go. */
export const DESIGNS = {
    pass: {
        name: "Perfect pass, while typing",
        options: { lines: "Five lines", ring: "Ring", bar: "Like Practice" },
    },
    slip: {
        name: "Perfect pass, after a slip",
        options: { stay: "Stay there", page: "Own page" },
    },
    medal: {
        name: "Perfect pass, when it's passed",
        options: { gather: "Digits become the medal", light: "Light runs through" },
    },
    invite: {
        name: "Sign-in, after the first session",
        options: { page: "Own page", sheet: "From below", card: "Card on Today" },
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

export function isDesign<Id extends DesignId>(id: Id, option: OptionOf<Id>): boolean {
    return signalOf(id)[0]() === option;
}

export function pickDesign(id: DesignId, option: string): void {
    localStorage.setItem(keyOf(id), option);
    signalOf(id)[1](option);
}
