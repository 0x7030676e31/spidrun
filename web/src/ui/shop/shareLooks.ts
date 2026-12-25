import type { ItemFor } from "@spidrun/core";

import { blend, css, type Rgb, rgbOf, WHITE } from "../../lib/color";

/** What is behind a shared picture, and the colors of the words on it. */
export interface ShareLook {
    file: string;
    ground: string;
    ink: string;
    /** For smaller words. */
    soft: string;
    /** For the site's name. */
    link: string;
    /** Land or sea along the lower edge, for circles of digits to set behind. */
    hasLand?: true;
    /** How far in from the edges digits begin, where a frame stands. */
    frame?: number;
}

const BLACK: Rgb = [0, 0, 0];
const GREEN = "#58cc02";

export const SHARE_LOOKS: Record<ItemFor<"share">, ShareLook> = {
    "share-paper": {
        file: new URL("../../assets/shop/share-paper.webp", import.meta.url).href,
        ground: "#f4e6c9",
        ink: "#302b25",
        soft: "#595044",
        link: "#2f7300",
    },
    "share-blueprint": {
        file: new URL("../../assets/shop/share-blueprint.webp", import.meta.url).href,
        ground: "#0d3c61",
        ink: "#f4f8fa",
        soft: "#c6dce9",
        link: GREEN,
    },
    "share-aurora": {
        file: new URL("../../assets/shop/share-aurora.webp", import.meta.url).href,
        ground: "#0f3242",
        ink: "#f4f8fa",
        soft: "#c5e3df",
        link: GREEN,
    },
    "share-frame": {
        file: new URL("../../assets/shop/share-frame.webp", import.meta.url).href,
        ground: "#1a1f2e",
        ink: "#ffe09a",
        soft: "#e3d6b8",
        link: GREEN,
        frame: 40,
    },
    "share-notebook": {
        file: new URL("../../assets/shop/share-notebook.webp", import.meta.url).href,
        ground: "#eee3c9",
        ink: "#302b25",
        soft: "#595044",
        link: "#2f650c",
    },
    "share-confetti": {
        file: new URL("../../assets/shop/share-confetti.webp", import.meta.url).href,
        ground: "#352039",
        ink: "#f4f8fa",
        soft: "#e3dce8",
        link: "#ffe09a",
    },
    "share-sunset": {
        file: new URL("../../assets/shop/share-sunset.webp", import.meta.url).href,
        ground: "#593647",
        ink: "#f4f8fa",
        soft: "#e3dce8",
        link: "#ffe09a",
        hasLand: true,
    },
    "share-stars": {
        file: new URL("../../assets/shop/share-stars.webp", import.meta.url).href,
        ground: "#182840",
        ink: "#f4f8fa",
        soft: "#e3dce8",
        link: "#ffe09a",
        hasLand: true,
    },
    "share-waves": {
        file: new URL("../../assets/shop/share-waves.webp", import.meta.url).href,
        ground: "#17434a",
        ink: "#f4f8fa",
        soft: "#e3dce8",
        link: "#ffe09a",
        hasLand: true,
    },
};

const LOOKS: ReadonlyMap<string | null, ShareLook> = new Map(Object.entries(SHARE_LOOKS));

export const shareLook = (id: string | null): ShareLook | null => LOOKS.get(id) ?? null;

/** What the words of the picture stand on: darker than what is above it, or lighter under dark words. */
export function panelBehind({ ink, ground }: ShareLook): { face: string; edge: string } {
    const words = rgbOf(ink);
    const face = blend(rgbOf(ground), words[0] + words[1] + words[2] > 380 ? BLACK : WHITE, 0.3);

    return { face: css(face), edge: css(blend(face, words, 0.22)) };
}
