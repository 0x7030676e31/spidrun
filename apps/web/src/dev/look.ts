/** How the app looks, on top of what the device asks for. The first option of each changes nothing. */
export const LOOKS = {
    theme: { name: "Theme", options: { system: "Device", dark: "Dark", light: "Light" } },
    palette: {
        name: "Color",
        options: {
            lime: "Lime",
            mint: "Mint",
            ocean: "Ocean",
            grape: "Grape",
            rose: "Rose",
            ember: "Ember",
        },
    },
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
    const { dataset, style } = document.documentElement;
    dataset.theme = lookOf("theme");
    dataset.palette = lookOf("palette");
    style.fontSize = lookOf("text");
}

export function pickLook(id: LookId, option: string): void {
    localStorage.setItem(keyOf(id), option);
    applyLook();
}
