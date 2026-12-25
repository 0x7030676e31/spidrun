import type { ItemFor, ItemId, Worn } from "@spidrun/core";

import type { Band, Costume } from "./rhoArt";
import { area, dot, line } from "./shapes";

/** One shape with its own edge below it. */
const raised = (d: string, face: string, edge: string, drop = 2): string =>
    area(d, edge, `transform="translate(0 ${drop})"`) + area(d, face);

const star = (x: number, y: number, size: number, color: string): string =>
    area(
        "M0-1L.3-.36 1-.3.48.16.62.85 0 .48-.62.85-.48.16-1-.3-.3-.36Z",
        color,
        `transform="translate(${x} ${y}) scale(${size})" stroke="${color}" stroke-width="0.3" stroke-linejoin="round"`,
    );

/** One side of the headphones; `lean` turns it with the head. */
const cup = (x: number, face: number, lean: number): string =>
    `<g transform="rotate(${lean} ${x} 67)"><rect x="${x - 7}" y="54" width="14" height="28" rx="7" fill="#1d262c"/><rect x="${face}" y="54" width="11" height="25.6" rx="5.5" fill="#ff7a4d"/></g>`;

/*
 * Drawn on the standing Rho. A hat ends above the headband's π, glasses follow the eyes, which every mood keeps in about
 * the same place, and what hangs around the neck goes under the paws.
 */
const HEAD: Record<ItemFor<"head">, string> = {
    cap:
        raised(
            "M66 33C80 28.5 101 29.5 109.5 36.5Q113 40.5 108 41.2C96 37.5 82 36.6 67 37.8Z",
            "#2583bd",
            "#155a88",
            1.8,
        ) +
        raised(
            "M32.5 38.5C31 20 43 9.5 58.5 9.5C74 9.5 86.5 20 86.5 36.8C70 33.8 48 34.6 32.5 38.5Z",
            "#2f9fe0",
            "#1b6ea3",
            1.2,
        ) +
        line("M58.5 10C48 15 43 24 43.5 35M58.5 10C69 15 74.5 23 75.5 33.8", 1.8, "#1b80bd") +
        `<ellipse cx="58.5" cy="9.4" rx="3.6" ry="2" fill="#1b6ea3"/>`,
    beanie:
        dot(60, 7.8, 6.4, "#b93a35") +
        dot(60, 6.8, 6.2, "#ff8a80") +
        area("M36 33.5C35 18.5 46 11 60 11C74 11 85 18.5 84 33.5Z", "#e8554e") +
        line("M48.5 16Q46 22.5 46.2 29.5M60 12V29.5M71.5 16Q74 22.5 73.8 29.5", 2.2, "#b93a35") +
        raised(
            "M35.5 28.7C50 24.7 70 24.7 84.5 28.7Q88 29.7 87.6 33.2L87.2 36.7Q86.8 39.7 83.5 39C70 36 50 36 36.5 39Q33.2 39.7 32.8 36.7L32.4 33.2Q32 29.7 35.5 28.7Z",
            "#f4f8fa",
            "#c9d6dd",
            1.6,
        ),
    wizard: `<g transform="translate(4.2 1.3) scale(0.93)">${
        area(
            "M36 38C46 25 54 14 57 5.5Q59 1.5 63.5 2L74 4.5Q77.5 5.6 74.5 8L70.5 11.5C73 20 78 29 84 38Z",
            "#7a4df0",
        ) +
        area("M57 5.5Q59 1.5 63.5 2L74 4.5Q77.5 5.6 74.5 8L70.5 11.5L69 6.8Q62 5 57 5.5Z", "#5a32c4") +
        area("M41.5 30.5C54 26.5 67 26.5 79.5 30.5L84 38H36Z", "#ffc21a") +
        star(58.5, 20.5, 3.8, "#ffd95c") +
        star(68.5, 24, 2.5, "#ffd95c") +
        raised(
            "M27 40.5C32 33 88 33 93 40.5C94.5 43 92 44.5 89 43.5C72 38 48 38 31 43.5C28 44.5 25.5 43 27 40.5Z",
            "#8f66f7",
            "#5a32c4",
            1.6,
        )
    }</g>`,
    grad:
        area("M37 20V37.6C51 33.8 69 33.8 83 37.6V20Z", "#2b3a44") +
        raised("M60 6L96 18.2Q98 19 96 19.8L60 31.8L24 19.8Q22 19 24 18.2Z", "#3d5260", "#24323b") +
        line("M60 19L88 24.5V33", 2.2, "#ffc21a") +
        area("M85.4 32.5H90.6L91.4 40Q88 41.5 84.6 40Z", "#ffc21a") +
        dot(60, 19, 2.2, "#ffc21a"),
    crown:
        raised(
            "M38.5 37L34.5 16.5Q34 13.8 36.3 15.4L47 23L58.4 9.5Q60 7.8 61.6 9.5L73 23L83.7 15.4Q86 13.8 85.5 16.5L81.5 37C68 33.3 52 33.3 38.5 37Z",
            "#ffc62b",
            "#d28a00",
            1.8,
        ) +
        area("M39.4 33.5C52 30 68 30 80.6 33.5L81.5 37C68 33.3 52 33.3 38.5 37Z", "#ffe38a") +
        dot(60, 26.5, 3, "#e8485c") +
        dot(48.5, 28, 2.1, "#49c0f8") +
        dot(71.5, 28, 2.1, "#49c0f8"),
    phones:
        line("M16.5 62C11 9 109 9 103.5 62", 7.6, "#1d262c") +
        line("M16.5 61C11 8.5 109 8.5 103.5 61", 4.6, "#4a5c68") +
        cup(15, 8.6, 5) +
        cup(105, 100.4, -5),
};

const EYES: Record<ItemFor<"eyes">, string> = {
    glasses: `<g fill="#fff" fill-opacity="0.16" stroke="#2b3a44" stroke-width="3"><circle cx="45.8" cy="62" r="10.5"/><circle cx="74.2" cy="62" r="10.5"/></g>${line("M56.3 61Q60 58.6 63.7 61M35.3 60L20.5 56.5M84.7 60L99.5 56.5", 2.8, "#2b3a44")}`,
    shades:
        line("M36 57.5L20 54.5M84 57.5L100 54.5", 3, "#171f24") +
        area(
            "M33.5 54.5Q46 52.5 57 55.2Q60 56.2 63 55.2Q74 52.5 86.5 54.5Q88.5 55 88.3 57.2C87.6 67 83 72 75.5 72C68 72 64.5 67.5 62.8 61.5Q60 59.8 57.2 61.5C55.5 67.5 52 72 44.5 72C37 72 32.4 67 31.7 57.2Q31.5 55 33.5 54.5Z",
            "#171f24",
        ) +
        line("M38.5 59L45 57.8M70 59L76.5 57.8", 2.6, "#5b7280"),
};

const BOW =
    "M0 0L-13.5-7.5Q-16.5-8.5-16.5-5.5V5.5Q-16.5 8.5-13.5 7.5ZM0 0L13.5-7.5Q16.5-8.5 16.5-5.5V5.5Q16.5 8.5 13.5 7.5Z";
const CHAIN = "M18 76C27 92 46 94 60 94C74 94 93 92 102 76";

const NECK: Record<ItemFor<"neck">, string> = {
    bow: `<g transform="translate(60 92.5) scale(0.9)">${raised(BOW, "#e8485c", "#a92c42")}<rect x="-4.4" y="-5" width="8.8" height="10" rx="3" fill="#ff7685"/></g>`,
    chain: `<g fill="none" stroke-width="4.6"><path d="${CHAIN}" stroke="#c98200"/><path d="${CHAIN}" stroke="#ffd24a" stroke-width="2.8"/></g>${dot(60, 95.4, 8.4, "#c98200")}${dot(60, 94, 8.2, "#ffc62b")}${line("M55.6 91.6Q60 90.8 64.6 91.6M58 91.4L57.4 97.3M62.5 91.4V96.3Q62.6 97.3 63.7 97.1", 1.8, "#a86a00")}`,
};

/** The first one is left out: a mood can have a color of its own as long as no other was picked. */
const BANDS: Record<Exclude<ItemFor<"band">, "band-green">, Band> = {
    "band-red-hot": { face: "#ff4b2b", shade: "#c2270b", pi: "#ffe3d6" },
    "band-pink": { face: "#ff4fa3", shade: "#c21f74", pi: "#ffe4f1" },
    "band-violet": { face: "#a560ff", shade: "#7330d4", pi: "#f3e8ff" },
    "band-blue": { face: "#1cb0f6", shade: "#0f78c2", pi: "#e2f6ff" },
    "band-rainbow": {
        face: "#1cb0f6",
        shade: "#5b36b8",
        pi: "#ffffff",
        stripes: ["#ff8a1f", "#ff3d5e", "#ff4fa3", "#a560ff", "#1cb0f6"],
    },
};

const pieces = <T>(drawings: Record<string, T>, make: (drawing: T) => Costume): [string, Costume][] =>
    Object.entries(drawings).map(([id, drawing]) => [id, make(drawing)]);

/** For Pi Day. It isn't something to own. */
export const PARTY_HAT: Costume = {
    head:
        area("M44.5 35L58 3.5Q60 .5 62 3.5L75.5 35C66 32.3 54 32.3 44.5 35Z", "#ff6fa8") +
        area(
            "M50.2 21.7L69.9 21.9L72.3 27.5C64 25.3 56 25.3 47.7 27.6ZM55 10.5H65L67.2 15.7H52.8Z",
            "#ffd23e",
        ) +
        area("M44.5 35L45.7 32.2C55 29.6 65 29.6 74.3 32.2L75.5 35C66 32.3 54 32.3 44.5 35Z", "#d8447f") +
        dot(60, 3.6, 5, "#fff3c4") +
        dot(60, 2.8, 4.6, "#fff"),
};

const PIECES: ReadonlyMap<string, Costume> = new Map([
    ...pieces(HEAD, (head) => ({ head })),
    ...pieces(EYES, (eyes) => ({ eyes })),
    ...pieces(NECK, (neck) => ({ neck })),
    ...pieces(BANDS, (band) => ({ band })),
]);

/** Everything Rho has on. */
export const costumeOf = ({ head, eyes, neck, band }: Worn): Costume =>
    Object.assign({}, ...[head, eyes, neck, band].map((id) => id && PIECES.get(id)));

interface KeyColors {
    face: string;
    edge: string;
    ink: string;
    /** The way through a group, drawn on the keys, and a digit on it. */
    guide: string;
    guideInk: string;
}

const KEYS: Record<Exclude<ItemFor<"keys">, "keys-slate">, KeyColors> = {
    "keys-ocean": { face: "#1f6f9f", edge: "#134a6b", ink: "#eaf7ff", guide: "#ffb63b", guideInk: "#1a1207" },
    "keys-berry": { face: "#a23a72", edge: "#6d224a", ink: "#ffeef6", guide: "#ffcf4a", guideInk: "#1a1207" },
    "keys-gold": { face: "#f0b01c", edge: "#a86f00", ink: "#3b2600", guide: "#7d3c00", guideInk: "#fff6d6" },
};

/** Style properties for whatever has keys in it. Slate is what the app has without any. */
export function keyColors(id: ItemId | null): Record<string, string> {
    const colors = new Map<string | null, KeyColors>(Object.entries(KEYS)).get(id);

    return colors
        ? {
              "--key": colors.face,
              "--key-edge": colors.edge,
              "--key-ink": colors.ink,
              "--guide": colors.guide,
              "--guide-on": colors.guideInk,
          }
        : {};
}
