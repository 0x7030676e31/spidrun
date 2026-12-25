import type { ItemFor } from "@spidrun/core";

import type { Costume } from "../rhoArt";
import { area, dot, line } from "../shapes";
import { around, kerchief, strap } from "./around";

/** One shape with its own edge below it. */
export const raised = (d: string, face: string, edge: string, drop = 2): string =>
    area(d, edge, `transform="translate(0 ${drop})"`) + area(d, face);

const ring = (x: number, y: number, rx: number, ry: number, color: string, width: number): string =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-width="${width}"/>`;

const STAR = "M0-12L4-5 12-4 6 2 8 11 0 7-8 11-6 2-12-4-4-5Z";

const starRim = (x: number): string =>
    `<g transform="translate(${x} 62)" fill="none" stroke-linejoin="round">` +
    `<path d="${STAR}" transform="translate(0 1.5)" stroke="#c58a16" stroke-width="3.4"/>` +
    `<path d="${STAR}" stroke="#ffd34f" stroke-width="3.4"/></g>`;

const WHITE = "#fff5df";
const GOLD = "#ffd34f";
const GOLD_EDGE = "#c58a16";

export const HATS: Record<
    "flower" | "pirate" | "tophat" | "halo" | "bunny" | "chef" | "cowboy" | "propeller",
    Costume
> = {
    flower: {
        head:
            area("M88 34Q97 22 107 28Q103 38 91 37Z", "#398c2b") +
            raised(
                "M90 25C82 17 89 12 94 18C97 8 105 13 102 20C113 18 115 26 106 29C114 36 107 42 101 35C98 44 90 40 93 33C83 36 81 28 90 25Z",
                "#fff5df",
                "#d8c49b",
            ) +
            dot(98, 27, 5, "#ffc62b"),
    },
    pirate: {
        head:
            raised(
                "M24 35Q17 17 31 22L40 25Q60-6 80 25L89 22Q103 17 96 35L87 38Q60 31 33 38Z",
                "#3d5260",
                "#24323b",
            ) +
            line("M28 25L40 29Q60 1 80 29L92 25", 2.5, "#ffc62b") +
            area("M54 23C51 13 69 13 66 23L64 25V29H56V25Z", "#fff5df") +
            dot(57, 21, 1.7, "#24323b") +
            dot(63, 21, 1.7, "#24323b"),
    },
    tophat: {
        head:
            raised("M39 7Q60 2 81 7L77 33H43Z", "#3d5260", "#24323b") +
            area("M42 25Q60 22 78 25L77 33H43Z", "#ef5960") +
            raised("M30 33Q60 27 90 33Q94 38 87 39Q60 34 33 39Q26 38 30 33Z", "#3d5260", "#24323b"),
    },
    halo: {
        head: ring(60, 14, 25, 7, "#c58a16", 5) + ring(60, 12, 25, 7, "#ffd34f", 5),
    },
    bunny: {
        head:
            raised("M39 32C32 19 32 2 39 2C46 2 48 19 49 31Z", WHITE, "#cbbfac") +
            raised("M69 31L70 10C70 1 77 0 81 5L91 16Q94 22 88 23L79 17L80 32Z", WHITE, "#cbbfac") +
            line("M40 9L43 25M76 10L85 18", 5, "#f6a0ad") +
            raised("M34 34Q60 28 86 34L85 38Q60 33 35 38Z", WHITE, "#cbbfac", 1),
    },
    chef: {
        head:
            raised(
                "M39 27C23 26 25 7 39 9C42-2 56-1 61 6C72-4 86 4 84 12C99 13 95 29 82 28L80 36H40Z",
                WHITE,
                "#c7d4da",
            ) + raised("M40 27Q60 30 80 27V36Q60 33 40 36Z", "#e5edf0", "#b8c8d0", 1.5),
    },
    cowboy: {
        head:
            raised("M37 32L40 12Q42 7 50 12Q60 18 70 12Q78 7 80 12L84 32Z", "#b8773f", "#66391c") +
            area("M38 26Q60 31 82 26L84 32H37Z", "#5a3018") +
            raised(
                "M24 25Q29 36 43 32Q60 28 77 32Q91 36 96 25Q103 22 100 31Q96 44 79 38Q60 34 41 38Q24 44 20 31Q17 22 24 25Z",
                "#9a5f30",
                "#66391c",
                1.5,
            ) +
            dot(60, 30, 3, GOLD),
    },
    propeller: {
        head:
            line("M60 17V8", 3, "#536c80") +
            raised("M59 8Q34 0 31 7Q30 14 59 11Q84 19 89 12Q91 5 61 8Z", "#49c0f8", "#2186b4", 1) +
            dot(60, 9, 3, GOLD) +
            area("M35 34C35 11 85 11 85 34Z", "#ef5960") +
            area("M47 33Q45 21 55 18H65Q75 21 73 33Z", GOLD) +
            raised("M34 31Q60 27 86 31V37Q60 33 34 37Z", "#49c0f8", "#2186b4", 1),
    },
};

const heart = (x: number): string =>
    `<g transform="translate(${x} 61)" fill="none" stroke-linejoin="round">` +
    '<path d="M0 10C-22-3-9-17 0-7C9-17 22-3 0 10Z" stroke="#b33260" stroke-width="4" transform="translate(0 1.5)"/>' +
    '<path d="M0 10C-22-3-9-17 0-7C9-17 22-3 0 10Z" stroke="#ff70a0" stroke-width="3.5"/></g>';

export const EYEWEAR: Record<"stars" | "monocle" | "patch" | "hearts" | "goggles", Costume> = {
    stars: {
        eyes:
            strap(35, 59, 55, 3, GOLD_EDGE) +
            strap(85, 59, 55, 3, GOLD_EDGE) +
            line("M58 60Q60 58 62 60", 3, GOLD_EDGE) +
            starRim(46) +
            starRim(74),
    },
    monocle: {
        eyes:
            line("M84 66C87 76 94 81 103 79", 2, "#ffc62b") +
            ring(74, 63.5, 11, 11, "#c58a16", 3.5) +
            ring(74, 62, 11, 11, "#ffd34f", 3.5),
    },
    patch: {
        eyes:
            strap(66, 57.5, 53, 3, "#394956", false) +
            strap(84, 64, 71, 3, "#394956") +
            raised("M62 54Q74 50 86 55L85 64Q74 80 63 65Z", "#394956", "#202c36", 1.5),
    },
    hearts: {
        eyes:
            strap(34, 58, 55, 3, "#b33260") +
            strap(86, 58, 55, 3, "#b33260") +
            line("M58 60Q60 58 62 60", 3, "#b33260") +
            heart(46) +
            heart(74),
    },
    goggles: {
        eyes:
            strap(33, 60, 60, 6, "#855333") +
            strap(87, 60, 60, 6, "#855333") +
            '<g fill="none" stroke="#855333" stroke-width="5"><rect x="33" y="51" width="25" height="22" rx="8"/><rect x="62" y="51" width="25" height="22" rx="8"/></g>' +
            '<g fill="#d3f6ff" fill-opacity="0.16" stroke="#cce8ed" stroke-width="2.5"><rect x="34" y="50" width="23" height="21" rx="7"/><rect x="63" y="50" width="23" height="21" rx="7"/></g>' +
            line("M58 59Q60 56 62 59", 3, "#855333"),
    },
};

const flower = (x: number, y: number, color: string): string =>
    `<g transform="translate(${x} ${y})">${raised(
        "M0-4C-8-12-13-3-6 1C-11 9-1 13 2 6C10 12 15 3 7 0C12-8 3-12 0-4Z",
        color,
        "#bf6352",
        1,
    )}${dot(1, 1, 3, GOLD)}</g>`;

export const NECKWEAR: Record<"scarf" | "cape" | "tie" | "bandana" | "lei", Costume> = {
    scarf: {
        neck:
            raised("M67 92L79 90L82.5 104Q77 107 70.5 105Z", "#ef5960", "#b33246", 1.6) +
            line("M74.5 101.5L75 104.5M78.5 101L79 104", 1.8, "#b33246") +
            around(80, 89.5, 9.4, "#b33246") +
            around(80, 89.5, 7.6, "#ef5960"),
    },
    cape: {
        back: raised("M29 70Q60 61 91 70L112 104Q91 115 60 102Q29 115 8 104Z", "#ef4952", "#b33246"),
        neck: around(80, 90, 4, "#ef4952") + dot(60, 93, 4.5, "#c58a16") + dot(60, 92, 4.5, "#ffc62b"),
    },
    tie: {
        neck:
            raised("M56.5 91H63.5L67.5 100.5L60 106L52.5 100.5Z", "#49b6ef", "#2677ae", 1.6) +
            line("M56 98.5L62 93.5M58.5 102.5L65 97", 2.2, "#c6ecff") +
            raised("M52.5 85.5Q60 88 67.5 85.5L64 94.5H56Z", "#49b6ef", "#2677ae", 1.4),
    },
    bandana: {
        neck:
            kerchief(78, 88.5, 107, "#b33246") +
            kerchief(78, 88.5, 105, "#ef5960") +
            [
                [28, 86],
                [48, 92.5],
                [60, 98.5],
                [72, 92.5],
                [92, 86],
            ]
                .map(([x = 0, y = 0]) => dot(x, y, 1.9, WHITE))
                .join(""),
    },
    lei: {
        neck: [
            [21, 79],
            [32, 89.5],
            [45, 95.5],
            [59, 97.5],
            [73, 95.5],
            [86, 89.5],
            [97, 79],
        ]
            .map(([x = 0, y = 0], i) => flower(x, y, i % 2 ? WHITE : "#ff8593"))
            .join(""),
    },
};

/** Drawn for the paw at the right of the picture, the way he stands. */
export const IN_PAW: Record<ItemFor<"paw">, Costume> = {
    pencil: {
        paw: `<g transform="rotate(22 91 83)">${
            raised("M87 61H97V96L92 105L87 96Z", "#ffd34f", "#c58a16") +
            area("M87 94H97L92 105Z", "#ffe4b9") +
            area("M89.5 101H94.5L92 105Z", "#35241d") +
            area("M87 61Q92 57 97 61V68H87Z", "#ef5960") +
            area("M87 68H97V72H87Z", "#e4edf0")
        }</g>`,
    },
    balloon: {
        paw:
            line("M102 39C117 55 84 66 89 85", 1.8, "#c58a16") +
            raised("M101 41L97 46H106Z", "#ef5960", "#b33246") +
            raised("M85 24C85 3 117 3 117 24C117 35 108 43 101 43C94 43 85 35 85 24Z", "#ef5960", "#b33246"),
    },
    pie: {
        paw:
            raised("M80 86L114 79L110 98L83 101Z", "#e8aa51", "#b77535") +
            area("M83 88L112 82L110 93L84 97Z", "#c94b55") +
            raised("M78 83L106 73Q113 73 115 79L84 91Z", "#ef5960", "#b77535") +
            line("M85 81L94 87M95 77L105 83M84 86L109 77", 3, "#ffd487") +
            line("M106 74Q112 74 114 79", 4, "#ffd487"),
    },
    flag: {
        paw:
            line("M85 95V58", 4, "#91633f") +
            raised("M87 58L110 64L87 75Z", "#49c0f8", "#2186b4") +
            dot(85, 57, 3, GOLD),
    },
    cocoa: {
        paw:
            '<rect x="99" y="78" width="14" height="15" rx="6" fill="none" stroke="#2677ae" stroke-width="5"/>' +
            raised("M80 76H103V95Q91 102 80 95Z", "#49b6ef", "#2677ae") +
            '<ellipse cx="91.5" cy="76" rx="11.5" ry="4" fill="#75452d"/>' +
            raised("M87 70Q91 68 96 70V76Q91 78 87 76Z", WHITE, "#d2c2ac", 1),
    },
    magnifier: {
        paw:
            line("M84 94L96 77", 7, "#2677ae") +
            '<circle cx="99" cy="67" r="12" fill="#b5efff" fill-opacity="0.25" stroke="#2677ae" stroke-width="5"/>' +
            '<circle cx="99" cy="66" r="12" fill="none" stroke="#49c0f8" stroke-width="3"/>' +
            line("M94 61L98 59", 2.5, WHITE),
    },
    wand: {
        paw:
            line("M83 96L99 66", 5, "#7145bd") +
            line("M87 88L90 82", 5, WHITE) +
            `<g transform="translate(101 61)">${raised(STAR, GOLD, GOLD_EDGE)}</g>`,
    },
};
