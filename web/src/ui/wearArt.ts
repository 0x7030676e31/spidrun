import type { ItemFor, ItemId, Worn } from "@spidrun/core";

import type { Band, Costume } from "./rhoArt";
import { area, dot, line } from "./shapes";
import { strap } from "./shop/around";
import { EYEWEAR, HATS, IN_PAW, NECKWEAR, raised } from "./shop/rhoThings";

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
const HEAD: Record<Exclude<ItemFor<"head">, keyof typeof HATS>, string> = {
    // The visor comes out from under the dome, so there is no seam to line up.
    cap:
        raised(
            "M42 30.5H86C98 31 108.5 35.6 111.6 40.4C113 43 110.4 44.4 107.4 43.2C90 37 64 37.4 42 30.5Z",
            "#2583bd",
            "#155a88",
            1.7,
        ) +
        area("M33 38.2C31 20 43 10 59 10C75 10 87 20 88 34.8C74 31 49 32.2 33 38.2Z", "#2f9fe0") +
        area("M33 38.2C31 20 43 10 59 10C51 16.5 48.6 25 49.6 33.8Q41 35.2 33 38.2Z", "#4bb4ee") +
        line("M59 10C68 15.4 72.6 23 73.2 32.3", 1.5, "#1b80bd") +
        dot(59, 9.8, 2.8, "#1b6ea3"),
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
        area("M37.6 22L38.6 37.2C52 33.8 68 33.8 81.4 37.2L82.4 22Z", "#2b3a44") +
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

const EYES: Record<Exclude<ItemFor<"eyes">, keyof typeof EYEWEAR>, string> = {
    glasses: `<g fill="#fff" fill-opacity="0.16" stroke="#2b3a44" stroke-width="3"><circle cx="45.8" cy="62" r="10.5"/><circle cx="74.2" cy="62" r="10.5"/></g>${line("M56.3 61Q60 58.6 63.7 61", 2.8, "#2b3a44")}${strap(35, 60, 56.5, 2.8, "#2b3a44")}${strap(85, 60, 56.5, 2.8, "#2b3a44")}`,
    shades:
        strap(36, 57.5, 54.5, 3, "#171f24") +
        strap(84, 57.5, 54.5, 3, "#171f24") +
        area(
            "M33.5 54.5Q46 52.5 57 55.2Q60 56.2 63 55.2Q74 52.5 86.5 54.5Q88.5 55 88.3 57.2C87.6 67 83 72 75.5 72C68 72 64.5 67.5 62.8 61.5Q60 59.8 57.2 61.5C55.5 67.5 52 72 44.5 72C37 72 32.4 67 31.7 57.2Q31.5 55 33.5 54.5Z",
            "#171f24",
        ) +
        line("M38.5 59L45 57.8M70 59L76.5 57.8", 2.6, "#5b7280"),
};

const BOW =
    "M0 0L-13.5-7.5Q-16.5-8.5-16.5-5.5V5.5Q-16.5 8.5-13.5 7.5ZM0 0L13.5-7.5Q16.5-8.5 16.5-5.5V5.5Q16.5 8.5 13.5 7.5Z";

/** Hangs from one side of his body to the other, where the links turn away. */
const LINKS = Array.from({ length: 15 }, (_, i) => {
    const turn = Math.PI * (i / 14);
    const [x, y] = [60 - 38 * Math.cos(turn), 76.5 + 17 * Math.sin(turn)];
    const lean = (Math.atan2(17 * Math.cos(turn), 38 * Math.sin(turn)) * 180) / Math.PI;
    const link = (color: string, width: number, drop: number) =>
        `<ellipse rx="${(2.2 + 2.2 * Math.sin(turn) ** 0.5).toFixed(2)}" ry="2.8" fill="none" stroke="${color}" stroke-width="${width}" transform="translate(${x.toFixed(2)} ${(y + drop).toFixed(2)}) rotate(${lean.toFixed(1)})"/>`;

    return link("#bb7c12", 2.8, 1) + link("#ffd34f", 1.8, 0);
}).join("");

const NECK: Record<Exclude<ItemFor<"neck">, keyof typeof NECKWEAR>, string> = {
    bow: `<g transform="translate(60 92.5) scale(0.9)">${raised(BOW, "#e8485c", "#a92c42")}<rect x="-4.4" y="-5" width="8.8" height="10" rx="3" fill="#ff7685"/></g>`,
    chain:
        LINKS +
        dot(60, 97, 8.5, "#bb7c12") +
        dot(60, 95, 8.5, "#ffd34f") +
        line("M55 92H65M57.5 92L57 98M62.5 92V97Q62.5 99 64 98", 1.9, "#8a5600"),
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
    "band-ice": { face: "#c8efff", shade: "#7db6cf", pi: "#165985" },
    "band-gold": { face: "#ffe04d", shade: "#d99a00", pi: "#7a4a00" },
    "band-night": { face: "#34507a", shade: "#1f3354", pi: "#ffd95c" },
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
    ...[HATS, EYEWEAR, NECKWEAR, IN_PAW].flatMap((things) => Object.entries(things)),
]);

/** Everything Rho has on. */
export const costumeOf = ({ head, eyes, neck, paw, band }: Worn): Costume =>
    Object.assign(
        band ? {} : { band: null },
        ...[head, eyes, neck, paw, band].map((id) => id && PIECES.get(id)),
    );

/** One of the things he wears, without him. Empty for a headband, which is only a color. */
export function drawingOf(item: ItemId): string {
    const { head = "", eyes = "", neck = "", back = "", paw = "" } = PIECES.get(item) ?? {};

    return back + neck + eyes + head + paw;
}
