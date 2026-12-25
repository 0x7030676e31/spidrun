import { createSignal, type Signal } from "solid-js";

export interface Design {
    name: string;
    options: Readonly<Record<string, string>>;
}

/** Moments with more than one version, the one that ships first. Once one is picked, the others and their entry go. */
const DESIGNS = {} as const satisfies Record<string, Design>;

/** The same, to go through them even when there are none. */
export const ALL_DESIGNS: Readonly<Record<string, Design>> = DESIGNS;

export type DesignId = keyof typeof DESIGNS;
export type OptionOf<Id extends DesignId> = keyof ((typeof DESIGNS)[Id] & Design)["options"] & string;

const keyOf = (id: string): string => `spidrun:dev:design:${id}`;
const signals = new Map<string, Signal<string>>();

function signalOf(id: string): Signal<string> {
    const options = ALL_DESIGNS[id]?.options ?? {};
    const kept = localStorage.getItem(keyOf(id)) ?? "";
    const known = signals.get(id) ?? createSignal(kept in options ? kept : (Object.keys(options)[0] ?? ""));
    signals.set(id, known);

    return known;
}

export const designOf = (id: string): string => signalOf(id)[0]();

export function isDesign<Id extends DesignId>(id: Id, option: OptionOf<Id>): boolean {
    return designOf(id) === option;
}

export function pickDesign(id: string, option: string): void {
    localStorage.setItem(keyOf(id), option);
    signalOf(id)[1](option);
}
