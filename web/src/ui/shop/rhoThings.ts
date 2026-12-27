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
            raised("M71 31C70 22 70 15 72 9C74 2.6 81 1.6 85 5.6C81.6 13 81 22 81 32Z", WHITE, "#cbbfac") +
            line("M40 9.6L43 25M76 25.5V17.5", 5, "#f6a0ad") +
            // The tip of the other one hangs over.
            raised(
                "M74 5.4C79-.4 88 1.6 93.6 9.4Q98.4 17 95.4 22.4Q92.6 25.6 89 21.4C86.4 15.6 80.6 12.4 74.2 13.4Q70.8 10 74 5.4Z",
                WHITE,
                "#cbbfac",
                1.6,
            ) +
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

const cardLens = (x: number, color: string): string =>
    raised(`M${x} 51H${x + 24}V73H${x}ZM${x + 3} 54V70H${x + 21}V54Z`, WHITE, "#b8c8d0", 1.5) +
    area(`M${x + 3} 54H${x + 21}V70H${x + 3}Z`, color, 'fill-opacity="0.45"');

const pixelLens = (x: number): string =>
    raised(`M${x} 53H${x + 28}V66H${x + 24}V70H${x + 4}V66H${x}Z`, "#171f24", "#0c1218", 1) +
    area(`M${x + 4} 56H${x + 8}V60H${x + 4}ZM${x + 8} 60H${x + 12}V64H${x + 8}Z`, WHITE);

export const EYEWEAR: Record<
    "stars" | "monocle" | "patch" | "hearts" | "goggles" | "threed" | "snorkel" | "pixel",
    Costume
> = {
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
    threed: {
        eyes:
            strap(34, 57, 55, 4, WHITE) +
            strap(86, 57, 55, 4, WHITE) +
            raised("M55 55H65V60H55Z", WHITE, "#b8c8d0", 1) +
            cardLens(32, "#ef4952") +
            cardLens(64, "#30c8ed"),
    },
    pixel: {
        eyes:
            strap(33, 56, 55, 4, "#171f24") +
            strap(87, 56, 55, 4, "#171f24") +
            area("M57 56H63V61H57Z", "#171f24") +
            pixelLens(31) +
            pixelLens(61),
    },
    snorkel: {
        eyes:
            strap(32, 60, 59, 6, "#2186b4") +
            strap(88, 60, 59, 6, "#2186b4") +
            line("M101 59H108Q114 59 114 53V17", 7, "#2186b4") +
            line("M101 58H108Q113 58 113 52V17", 4.5, "#49c0f8") +
            raised("M109 10H117V22H109Z", "#ff8593", "#b33246", 1) +
            raised(
                "M39 49H81Q91 49 91 59V65Q91 75 81 75H68L60 70L52 75H39Q29 75 29 65V59Q29 49 39 49ZM39 53Q33 53 33 59V65Q33 71 39 71H51L60 66L69 71H81Q87 71 87 65V59Q87 53 81 53Z",
                "#49c0f8",
                "#2186b4",
                1.5,
            ) +
            area(
                "M39 53H81Q87 53 87 59V65Q87 71 81 71H69L60 66L51 71H39Q33 71 33 65V59Q33 53 39 53Z",
                "#c8f1ff",
                'fill-opacity="0.22"',
            ),
    },
};

const flower = (x: number, y: number, color: string): string =>
    `<g transform="translate(${x} ${y})">${raised(
        "M0-4C-8-12-13-3-6 1C-11 9-1 13 2 6C10 12 15 3 7 0C12-8 3-12 0-4Z",
        color,
        "#bf6352",
        1,
    )}${dot(1, 1, 3, GOLD)}</g>`;

const feathers =
    raised(
        "M28 66C18 62 8 52 3 46C-2 44-5 47-3 54L1 64C-7 58-9 64-5 71L2 81C-5 77-7 83-1 89C7 96 20 92 31 84Z",
        "#f4f8fa",
        "#b8c8d0",
        2,
    ) + line("M1 64L15 77M2 81L15 87", 2.8, "#c7d4da");
// A little narrower than the square he is drawn in, which is all that a widget shows.
const wing = `<g transform="translate(6.8 16.5) scale(0.78)">${feathers}</g>`;

export const NECKWEAR: Record<
    "scarf" | "cape" | "tie" | "bandana" | "lei" | "bell" | "ribbon" | "wings",
    Costume
> = {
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
            [25, 80],
            [34.5, 89],
            [46.5, 94.5],
            [60, 96.5],
            [73.5, 94.5],
            [85.5, 89],
            [95, 80],
        ]
            .map(([x = 0, y = 0], i) => flower(x, y, i % 2 ? WHITE : "#ff8593"))
            .join(""),
    },
    bell: {
        neck:
            around(80, 89, 7, "#b33246") +
            around(80, 89, 5, "#ef4952") +
            line("M60 92V96", 4, GOLD_EDGE) +
            dot(60, 100, 8, GOLD_EDGE) +
            dot(60, 98.5, 8, GOLD) +
            dot(60, 98.5, 2, "#8a5600") +
            line("M60 100V104", 2, "#8a5600") +
            line("M55.5 95.5L57 94.5", 2, WHITE),
    },
    ribbon: {
        neck:
            strap(60, 96, 80, 7, "#2677ae", false) +
            strap(60, 96, 80, 7, "#2677ae", true) +
            strap(60, 95, 80, 3, WHITE, false) +
            strap(60, 95, 80, 3, WHITE, true) +
            dot(60, 100.5, 9.5, GOLD_EDGE) +
            dot(60, 99, 9.5, GOLD) +
            line("M55 96H65M57.5 96L57 102M62 96V100.5Q62 102 64 101", 2, "#9b650f"),
    },
    wings: {
        back: `${wing}<g transform="translate(120 0) scale(-1 1)">${wing}</g>`,
    },
};

/** Leans what is upright away from his face, around the paw that holds it. */
const leaning = (angle: number, art: string): string => `<g transform="rotate(${angle} 21 84)">${art}</g>`;

/** Drawn for the paw at his side, which is at 21, 84 and covers what is there. */
export const IN_PAW: Record<ItemFor<"paw">, Costume> = {
    pencil: {
        paw: leaning(
            -11,
            raised("M16.5 47L21 36.5L25.5 47Z", "#ffe4b9", "#d9b27c", 0) +
                area("M19.4 40.2L21 36.5L22.6 40.2Q21 41.6 19.4 40.2Z", "#35241d") +
                area("M16.5 47Q18 45.4 19.5 47Q21 45.4 22.5 47Q24 45.4 25.5 47V92H16.5Z", "#ffd34f") +
                area("M22.5 47Q24 45.4 25.5 47V92H22.5Z", "#e0a126") +
                area("M16.5 47Q18 45.4 19.5 47V92H16.5Z", "#ffe693") +
                area("M16.5 90H25.5V95H16.5Z", "#c8d6de") +
                line("M16.5 92.5H25.5", 1, "#93a7b3") +
                area("M16.5 95H25.5V97.5Q25.5 101 21 101Q16.5 101 16.5 97.5Z", "#ff8593"),
        ),
    },
    balloon: {
        paw:
            line("M12.5 29.5C6 42 18 54 13 66Q11.5 74 20.5 86", 1.6, "#e9f1f4") +
            area("M12.5 26.5L9.4 31.4H15.6Z", "#b33246") +
            raised(
                "M2 13.6C2 6 6.6 1.5 12.5 1.5C18.4 1.5 23 6 23 13.6C23 21 17.5 27.5 12.5 27.5C7.5 27.5 2 21 2 13.6Z",
                "#ef5960",
                "#b33246",
                1.2,
            ) +
            line("M6 12.6Q6.4 7.6 10 5.8", 2.4, "#ffb0b2"),
    },
    pie: {
        paw:
            raised("M3 72H34L30.4 86Q29.8 88 27.6 88H9.4Q7.2 88 6.6 86Z", "#c8d6de", "#7f95a2", 1.6) +
            line("M9.8 77L11.6 84.6M15.8 77L16.6 84.6M21.4 77L20.8 84.6M27.4 77L25.8 84.6", 1.4, "#93a7b3") +
            `<ellipse cx="18.5" cy="71.6" rx="17.6" ry="7.6" fill="#b77535"/>` +
            `<ellipse cx="18.5" cy="69.6" rx="17.6" ry="7.6" fill="#e8aa51"/>` +
            `<ellipse cx="18.5" cy="68.9" rx="13.8" ry="5.4" fill="#ffd487"/>` +
            line(
                "M12 67.2Q18.5 65.4 25.2 67.2M16 66.6L14.6 71.8M21.2 66.6V70.2Q21.4 72 23.8 71.6",
                2.2,
                "#c94b55",
            ),
    },
    flag: {
        paw: leaning(
            -9,
            line("M21 97V9", 3.6, "#91633f") +
                line("M20.2 96V10", 1.2, "#bd8a5e") +
                raised(
                    "M22.6 11C28 7.6 33 14 39.5 11.4Q45 9 49 11.4L44.6 19.2L49 27.4Q44 25.2 39.5 27.2C33 30 28 23.4 22.6 27Z",
                    "#49c0f8",
                    "#2186b4",
                    1.6,
                ) +
                line(
                    "M28.4 15.8Q33.4 17.6 38.8 16.2M31.4 16.8L30.8 22.4M36 16.8V21Q36.2 22.6 37.8 22.2",
                    2,
                    WHITE,
                ) +
                dot(21, 7.4, 3, GOLD_EDGE) +
                dot(21, 6.6, 2.8, GOLD),
        ),
    },
    cocoa: {
        paw:
            line("M9 63Q6.6 60 9 57T9 51M15.4 63Q13 60 15.4 57T15.4 51", 1.8, "#dfe9ee") +
            `<rect x="17" y="75.5" width="11" height="14" rx="5.5" fill="none" stroke="#2677ae" stroke-width="4"/>` +
            raised("M1.6 70H22.4V88Q22.4 94 16.4 94H7.6Q1.6 94 1.6 88Z", "#49b6ef", "#2677ae") +
            area("M1.6 80H22.4V84.6H1.6Z", "#c6ecff") +
            `<ellipse cx="12" cy="70" rx="10.4" ry="3.8" fill="#c6ecff"/>` +
            `<ellipse cx="12" cy="70.4" rx="8.6" ry="2.7" fill="#75452d"/>` +
            raised("M5.6 67.4Q8.4 65.8 11.2 67.4V70.6Q8.4 72 5.6 70.6Z", WHITE, "#d2c2ac", 0.8) +
            raised("M12.4 68.4Q15 67 17.6 68.4V71Q15 72.4 12.4 71Z", WHITE, "#d2c2ac", 0.8),
    },
    magnifier: {
        paw: leaning(
            -9,
            line("M21 71V97", 6.6, "#1b5c88") +
                line("M20.2 73V96", 3.4, "#2f9fe0") +
                line("M21 69V73", 4.6, "#c58a16") +
                `<circle cx="21" cy="57.4" r="11.4" fill="#c8f1ff" fill-opacity="0.5" stroke="#c58a16" stroke-width="3.8"/>` +
                `<circle cx="21" cy="56.4" r="11.4" fill="none" stroke="#ffd34f" stroke-width="3.4"/>` +
                line("M14.8 55Q15.6 51 19.4 50", 2.4, WHITE),
        ),
    },
    wand: {
        paw: leaning(
            -13,
            line("M21 98V54", 4.6, "#4b2c92") +
                line("M20.2 97V54", 2, "#8f66f7") +
                line("M21 98.4V95M21 60V57", 4.6, GOLD) +
                `<g transform="translate(21 44.5) scale(0.98)">${raised(STAR, GOLD, GOLD_EDGE)}${line("M-3.4-2.6Q-2.4-5-.6-6.6", 1.8, WHITE)}</g>` +
                dot(33.4, 53, 1.3, "#c4adff") +
                dot(9.4, 57.4, 1.6, "#c4adff"),
        ),
    },
    book: {
        paw: leaning(
            -9,
            raised("M5 64H28Q31 64 31 67V96H7Q3 96 3 92V68Q3 64 5 64Z", "#49b6ef", "#2677ae", 2) +
                area("M7 90H29V95H7Q4 92.5 7 90Z", WHITE) +
                line("M8 92.5H27", 1.6, "#d8c49b") +
                raised("M7 62H29V89H7Q3 89 3 93V66Q3 62 7 62Z", "#49b6ef", "#2677ae", 1) +
                line("M8 64V87", 2.2, "#2677ae") +
                line("M12 72H24M15 72L14 81M21 72V79Q21 82 24 80.5", 2.6, GOLD),
        ),
    },
    lollipop: {
        paw: leaning(
            -10,
            line("M21 56V97", 3.4, WHITE) +
                dot(21, 47.4, 13.4, "#c23d72") +
                dot(21, 46, 13.4, "#ff70a0") +
                line(
                    "M21 46Q24 43 21.5 40.6Q17 39 14.8 44Q13.6 50.6 19.6 53.4Q27.4 55 29.6 47.6Q30.4 41 26.4 37.4",
                    3,
                    WHITE,
                ),
        ),
    },
    // Around the paw that holds it, so his ear stays free.
    icecream: {
        paw: leaning(
            -16,
            `<g transform="translate(21 90) scale(0.74) translate(-21 -90)">${
                raised("M10 65H32L23 94Q21 98 19 94Z", "#e8aa51", "#b77535", 1.5) +
                line("M14 71L26 80M17 81L23 86M28 71L16 80M25 81L19 87", 1.8, "#b77535") +
                raised(
                    "M8 62C3 48 15 43 21 49C29 42 39 51 34 62Q38 70 29 70Q23 73 19 69Q10 73 8 66Z",
                    "#ff9eae",
                    "#c76579",
                ) +
                raised(
                    "M10 49C6 36 16 31 23 35C34 33 39 46 31 51Q26 55 21 51Q14 55 10 49Z",
                    WHITE,
                    "#d8c49b",
                    1.5,
                ) +
                line("M23 33Q21 28 26 26", 2, "#568638") +
                dot(22, 34, 4, "#b33246") +
                dot(22, 33, 4, "#ef4952")
            }</g>`,
        ),
    },
};
