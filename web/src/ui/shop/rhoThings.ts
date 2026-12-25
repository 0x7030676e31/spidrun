import type { ItemFor } from "@spidrun/core";

import type { Costume } from "../rhoArt";
import { area, dot, line } from "../shapes";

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

export const HATS: Record<"flower" | "pirate" | "tophat" | "halo", Costume> = {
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
};

export const EYEWEAR: Record<"stars" | "monocle", Costume> = {
    stars: {
        eyes: line("M33 59L23 55M87 59L97 55M58 60Q60 58 62 60", 3, "#c58a16") + starRim(46) + starRim(74),
    },
    monocle: {
        eyes:
            line("M85 65C99 89 82 100 79 82", 2, "#ffc62b") +
            ring(74, 63.5, 11, 11, "#c58a16", 3.5) +
            ring(74, 62, 11, 11, "#ffd34f", 3.5),
    },
};

export const NECKWEAR: Record<"scarf" | "cape", Costume> = {
    scarf: {
        neck:
            raised("M64 91L77 89L82 110Q76 114 68 111Z", "#ef5960", "#b33246") +
            raised("M32 86Q60 97 88 86L87 94Q60 105 33 94Z", "#ef5960", "#b33246") +
            line("M72 105L73 110M77 104L78 109", 2, "#b33246"),
    },
    cape: {
        back: raised("M29 70Q60 61 91 70L112 104Q91 115 60 102Q29 115 8 104Z", "#ef4952", "#b33246"),
        neck: line("M35 88Q60 98 85 88", 4, "#ef4952") + dot(60, 94, 4.5, "#ffc62b"),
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
};
