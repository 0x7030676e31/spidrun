/** What a device can ask for and a browser on a desk doesn't. The first option of each changes nothing. */
export const LOOKS = {
    text: { name: "Text size", options: { "100%": "Normal", "115%": "Large", "130%": "Largest" } },
} as const;

export type LookId = keyof typeof LOOKS;

const keyOf = (id: LookId): string => `spidrun:dev:${id}`;

export function lookOf(id: LookId): string {
    const { options } = LOOKS[id];
    const kept = localStorage.getItem(keyOf(id)) ?? "";

    return kept in options ? kept : (Object.keys(options)[0] ?? "");
}

export function applyLook(): void {
    document.documentElement.style.fontSize = lookOf("text");
}

export function pickLook(id: LookId, option: string): void {
    localStorage.setItem(keyOf(id), option);
    applyLook();
}
