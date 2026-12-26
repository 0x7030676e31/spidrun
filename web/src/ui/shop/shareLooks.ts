import type { ItemFor } from "@spidrun/core";

import { blend, css, hexOf, type Rgb, rgbOf, WHITE } from "../../lib/color";

/** What is behind a shared picture, and the colors of the words on it. */
export interface ShareLook {
    file: string;
    /** Only what is drawn on it, without its ground and with its shadow, to be in front of the digits. */
    front: string;
    ground: string;
    ink: string;
    /** For smaller words. */
    soft: string;
    /** For the site's name. */
    link: string;
    /** The color of the land or sea along the lower edge, which goes on down to the end of the picture. */
    land?: string;
    /** What is drawn at the lower edge stands above the plate with the words. */
    endsAtPlate?: true;
    /** The corner with the drawing that tells it from the others, when that isn't the upper left one. */
    corner?: "100% 0" | "0 100%" | "100% 100%";
    /** How far in from the edges digits begin, where a frame stands. */
    frame?: number;
}

/** The other half of the shop's looks for a picture: a color alone. */
type InkId = Extract<ItemFor<"share">, `ink-${string}`>;

export const SHARE_INKS: Record<InkId, string> = {
    "ink-pink": "#ff7ab0",
    "ink-red": "#ff5046",
    "ink-mint": "#2fd6b0",
    "ink-gold": "#ffb020",
    "ink-pearl": "#e6edf3",
};

const INKS: ReadonlyMap<string | null, string> = new Map(Object.entries(SHARE_INKS));

export const shareInk = (id: string | null): string | null => INKS.get(id) ?? null;

const DEEP: Rgb = [10, 15, 20];
const BLACK: Rgb = [0, 0, 0];
const GREEN = "#58cc02";

export const SHARE_LOOKS: Record<Exclude<ItemFor<"share">, InkId>, ShareLook> = {
    "share-paper": {
        file: new URL("../../assets/shop/share-paper.webp", import.meta.url).href,
        front: new URL("../../assets/shop/share-paper-front.webp", import.meta.url).href,
        ground: "#f4e6c9",
        ink: "#302b25",
        soft: "#595044",
        link: "#2f7300",
    },
    "share-blueprint": {
        file: new URL("../../assets/shop/share-blueprint.webp", import.meta.url).href,
        front: new URL("../../assets/shop/share-blueprint-front.webp", import.meta.url).href,
        ground: "#0d3c61",
        ink: "#f4f8fa",
        soft: "#c6dce9",
        link: GREEN,
    },
    "share-aurora": {
        file: new URL("../../assets/shop/share-aurora.webp", import.meta.url).href,
        front: new URL("../../assets/shop/share-aurora-front.webp", import.meta.url).href,
        ground: "#0f3242",
        ink: "#f4f8fa",
        soft: "#c5e3df",
        link: GREEN,
    },
    "share-frame": {
        file: new URL("../../assets/shop/share-frame.webp", import.meta.url).href,
        front: new URL("../../assets/shop/share-frame-front.webp", import.meta.url).href,
        ground: "#1a1f2e",
        ink: "#ffe09a",
        soft: "#e3d6b8",
        link: GREEN,
        frame: 40,
    },
    "share-notebook": {
        file: new URL("../../assets/shop/share-notebook.webp", import.meta.url).href,
        front: new URL("../../assets/shop/share-notebook-front.webp", import.meta.url).href,
        ground: "#eee3c9",
        ink: "#302b25",
        soft: "#595044",
        link: "#2f650c",
        endsAtPlate: true,
        corner: "100% 0",
    },
    "share-confetti": {
        file: new URL("../../assets/shop/share-confetti.webp", import.meta.url).href,
        front: new URL("../../assets/shop/share-confetti-front.webp", import.meta.url).href,
        ground: "#352039",
        ink: "#f4f8fa",
        soft: "#e3dce8",
        link: "#ffe09a",
    },
    "share-sunset": {
        file: new URL("../../assets/shop/share-sunset.webp", import.meta.url).href,
        front: new URL("../../assets/shop/share-sunset-front.webp", import.meta.url).href,
        ground: "#593647",
        ink: "#f4f8fa",
        soft: "#e3dce8",
        link: "#ffe09a",
        land: "#423345",
        corner: "0 100%",
    },
    "share-stars": {
        file: new URL("../../assets/shop/share-stars.webp", import.meta.url).href,
        front: new URL("../../assets/shop/share-stars-front.webp", import.meta.url).href,
        ground: "#182840",
        ink: "#f4f8fa",
        soft: "#e3dce8",
        link: "#ffe09a",
        land: "#112138",
    },
    "share-waves": {
        file: new URL("../../assets/shop/share-waves.webp", import.meta.url).href,
        front: new URL("../../assets/shop/share-waves-front.webp", import.meta.url).href,
        ground: "#17434a",
        ink: "#f4f8fa",
        soft: "#e3dce8",
        link: "#ffe09a",
        land: "#035560",
        corner: "100% 100%",
    },
};

const LOOKS: ReadonlyMap<string | null, ShareLook> = new Map(Object.entries(SHARE_LOOKS));

export const shareLook = (id: string | null): ShareLook | null => LOOKS.get(id) ?? null;

/** What the words of a picture stand on. */
export interface Plate {
    face: string;
    edge: string;
    /** Of its lower side. */
    low: string;
}

/** The dark ground of a picture in one color. */
export const groundOf = (ink: string): string => hexOf(blend(DEEP, rgbOf(ink), 0.09));

/** What is around the plate: the color itself, only dark. Mixed with a dark blue, gold would turn green. */
export const skyOf = (ink: string, ground: string): string =>
    css(blend(blend(BLACK, rgbOf(ink), 0.3), rgbOf(ground), 0.2));

/** The plate with an edge of the color. */
export const plateIn = (ink: string, ground: string): Plate => ({
    face: ground,
    edge: ink,
    low: css(blend(rgbOf(ink), rgbOf(ground), 0.45)),
});

/** Darker than what is behind it, or lighter under dark words. */
export function plateOn({ ink, ground }: ShareLook): Plate {
    const words = rgbOf(ink);
    const isDark = words[0] + words[1] + words[2] > 380;
    const face = blend(rgbOf(ground), isDark ? BLACK : WHITE, isDark ? 0.36 : 0.6);

    return {
        face: css(face),
        edge: css(blend(face, words, 0.24)),
        low: css(blend(face, isDark ? BLACK : words, isDark ? 0.45 : 0.42)),
    };
}
