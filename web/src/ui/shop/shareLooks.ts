import type { ItemFor } from "@spidrun/core";

/** What is behind a shared picture, and the colors of the words on it. */
export interface ShareLook {
    file: string;
    ground: string;
    ink: string;
    /** For smaller words. */
    soft: string;
    /** For the site's name. */
    link: string;
    /** How far the digits stay from the edge, in px of the picture. */
    inset: number;
}

const GREEN = "#58cc02";

export const SHARE_LOOKS: Record<ItemFor<"share">, ShareLook> = {
    "share-paper": {
        file: new URL("../../assets/shop/share-paper.webp", import.meta.url).href,
        ground: "#f4e6c9",
        ink: "#302b25",
        soft: "#595044",
        link: "#2f7300",
        inset: 0,
    },
    "share-blueprint": {
        file: new URL("../../assets/shop/share-blueprint.webp", import.meta.url).href,
        ground: "#0d3c61",
        ink: "#f4f8fa",
        soft: "#c6dce9",
        link: GREEN,
        inset: 0,
    },
    "share-aurora": {
        file: new URL("../../assets/shop/share-aurora.webp", import.meta.url).href,
        ground: "#0f3242",
        ink: "#f4f8fa",
        soft: "#c5e3df",
        link: GREEN,
        inset: 0,
    },
    "share-frame": {
        file: new URL("../../assets/shop/share-frame.webp", import.meta.url).href,
        ground: "#1a1f2e",
        ink: "#ffe09a",
        soft: "#e3d6b8",
        link: GREEN,
        inset: 58,
    },
};

const LOOKS: ReadonlyMap<string | null, ShareLook> = new Map(Object.entries(SHARE_LOOKS));

export const shareLook = (id: string | null): ShareLook | null => LOOKS.get(id) ?? null;
