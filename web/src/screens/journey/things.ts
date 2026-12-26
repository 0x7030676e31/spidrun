import { area, dot, line } from "../../ui/shapes";

const GREEN = "#65b936";
const LEAF = "#398c2b";
const WOOD = "#bc733d";
const GOLD = "#ffc62b";
const RED = "#ef5960";
const CREAM = "#fff0c9";

const raised = (d: string, face: string, edge: string, drop = 3): string =>
    area(d, edge, `transform="translate(0 ${drop})"`) + area(d, face);

const oval = (x: number, y: number, rx: number, ry: number, fill: string): string =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;

const rect = (x: number, y: number, w: number, h: number, fill: string, r = 3): string =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;

const flower = (x: number, y: number): string =>
    line(`M${x} 89V${y}`, 3, LEAF) +
    area(`M${x} 83Q${x - 13} 72 ${x - 12} 83Q${x - 7} 90 ${x} 87Z`, GREEN) +
    dot(x - 5, y, 4.5, CREAM) +
    dot(x + 5, y, 4.5, CREAM) +
    dot(x, y - 5, 4.5, CREAM) +
    dot(x, y + 5, 4.5, CREAM) +
    dot(x, y, 3.5, GOLD);

const mushroom = (x: number, y: number, size: number): string =>
    `<g transform="translate(${x} ${y}) scale(${size})">${
        rect(-4, -18, 8, 18, "#d8c49b") +
        rect(-4, -20, 8, 18, CREAM) +
        raised("M-17-20C-15-43 15-43 17-20Q0-15-17-20Z", RED, "#b33246") +
        dot(-7, -27, 3.5, CREAM) +
        dot(6, -30, 4, CREAM)
    }</g>`;

const stone = (d: string): string => raised(d, "#a6b5ba", "#71878f");

const art = (drawing: string, width: number): string =>
    oval(50, 93, width, 3.5, "rgb(17 23 27 / 18%)") + drawing;

/** What stands along the way, in a square of 100 with the ground at 92. */
export const THINGS = {
    flowers: art(flower(35, 76) + flower(51, 65) + flower(69, 77), 25),
    mushrooms: art(mushroom(43, 90, 0.9) + mushroom(68, 91, 0.55), 30),
    stones: art(
        stone("M24 86Q20 71 35 67Q48 64 54 79L50 86Z") + stone("M52 89Q50 79 65 78Q78 78 80 89Z"),
        30,
    ),
    bush: art(
        raised(
            "M22 86C10 72 22 58 32 60C28 42 53 38 61 51C78 43 90 61 81 72C95 90 71 94 52 90C38 94 26 92 22 86Z",
            GREEN,
            LEAF,
        ) +
            dot(34, 72, 5, "#b33246") +
            dot(34, 70, 5, RED) +
            dot(58, 61, 5, "#b33246") +
            dot(58, 59, 5, RED) +
            dot(71, 81, 5, "#b33246") +
            dot(71, 79, 5, RED),
        37,
    ),
    sign: art(
        rect(45, 37, 10, 55, WOOD) +
            raised("M23 41H66L79 52L66 63H23Q20 63 20 60V44Q20 41 23 41Z", "#e8aa51", WOOD) +
            dot(29, 51, 2, WOOD),
        25,
    ),
    lamp: art(
        rect(46, 37, 8, 53, "#3d5260") +
            rect(39, 86, 22, 6, "#24323b") +
            raised("M32 22H68L62 47H38Z", "#3d5260", "#24323b") +
            area("M38 26H62L58 41H42Z", GOLD) +
            rect(48, 25, 4, 17, "#e8aa51") +
            dot(50, 13, 4, "#3d5260") +
            raised("M29 22L42 12H58L71 22Q72 25 68 25H32Q28 25 29 22Z", "#526b79", "#24323b"),
        20,
    ),
    bench: art(
        rect(25, 56, 7, 36, "#775137") +
            rect(68, 56, 7, 36, "#775137") +
            raised("M19 48H81Q85 48 85 52V57H15V52Q15 48 19 48Z", "#e8aa51", WOOD) +
            rect(15, 61, 70, 8, "#e8aa51") +
            raised("M16 74H84L90 81Q90 84 86 84H14Q10 84 10 81Z", "#e8aa51", WOOD),
        40,
    ),
    fire: art(
        line("M29 84L70 89M31 91L69 81", 9, "#775137") +
            line("M29 82L70 87M31 89L69 79", 7, WOOD) +
            raised(
                "M31 78C22 66 40 56 39 44L47 53Q59 42 54 30C80 49 81 72 66 81Q48 90 31 78Z",
                "#ff8a24",
                "#d96519",
            ) +
            area("M42 79Q35 68 49 60L53 68L60 57Q72 79 56 83Z", GOLD),
        31,
    ),
    pine: art(
        rect(44, 64, 12, 28, WOOD) +
            raised("M50 42L80 77Q83 82 76 83H24Q17 82 20 77Z", GREEN, LEAF) +
            raised("M50 25L75 58Q79 63 71 65H29Q21 63 25 58Z", GREEN, LEAF) +
            raised("M47 13Q50 9 53 13L69 35Q73 41 65 42H35Q27 41 31 35Z", GREEN, LEAF),
        31,
    ),
    cherry: art(
        area("M43 91L44 51L30 40L35 35L51 48L66 36L71 41L55 58L57 91Z", WOOD) +
            raised(
                "M19 51C6 39 16 22 30 25C27 7 51 3 60 17C77 7 94 26 82 38C100 55 80 70 64 62C49 76 27 68 28 59Q20 61 19 51Z",
                "#ff91a4",
                "#da5d7e",
            ) +
            dot(33, 39, 5, "#ffd2d6") +
            dot(62, 29, 5, "#ffd2d6") +
            dot(69, 51, 5, "#ffd2d6"),
        36,
    ),
    tent: art(
        raised("M36 29Q39 25 42 29L89 85Q92 90 86 90H15Q9 90 12 85Z", RED, "#b33246") +
            area("M39 32L65 90H13Z", "#ffd487") +
            area("M39 48L56 90H25Z", "#775137") +
            area("M39 48L40 85L25 90Z", "#fff0c9") +
            line("M38 29L33 23M39 29L44 23", 3, WOOD),
        42,
    ),
    pond: art(
        raised(
            "M10 73C13 59 36 58 46 63C66 51 93 63 91 78C93 94 66 94 50 89C28 98 7 90 10 73Z",
            GREEN,
            LEAF,
        ) +
            area(
                "M17 74C20 66 36 66 47 69C64 59 85 66 85 78C84 88 64 88 50 84C31 93 12 84 17 74Z",
                "#49bce8",
            ) +
            oval(64, 77, 12, 5, LEAF) +
            area("M64 77L69 72H61Z", "#49bce8") +
            area("M62 75Q52 69 57 65L63 69Q65 57 69 65L69 69Q78 64 76 70Q73 76 62 75Z", CREAM) +
            line("M26 74H34M39 81H45", 2.5, "#b5ebf5"),
        43,
    ),
    windmill: art(
        raised("M36 35H64L73 88H27Z", "#ffd487", "#bc733d") +
            raised("M28 37L47 18Q50 15 53 18L72 37Z", RED, "#b33246") +
            area("M43 90V75C43 65 57 65 57 75V90Z", "#775137") +
            `<g transform="translate(50 42) rotate(-40)">${raised(
                "M-4-4V-34H5V-12H29V-3H8V27H-1V5H-29V-4Z",
                "#ffc65c",
                "#c58a16",
                2,
            )}</g>` +
            dot(50, 44, 7, "#c58a16") +
            dot(50, 42, 7, GOLD),
        32,
    ),
    lighthouse: art(
        raised("M37 24H63L74 88H26Z", CREAM, "#d8c49b") +
            area("M35 37H65L67 49H33ZM30 65H70L72 77H28Z", RED) +
            rect(36, 12, 28, 16, GOLD) +
            rect(47, 12, 6, 16, "#e8aa51") +
            raised("M31 26H69V31H31Z", RED, "#b33246", 2) +
            dot(50, 5, 3, "#b33246") +
            raised("M30 13Q33 3 50 3Q67 3 70 13Z", RED, "#b33246", 2) +
            area("M44 90V83Q50 75 56 83V90Z", "#775137"),
        32,
    ),
} as const satisfies Record<string, string>;

export type Thing = keyof typeof THINGS;
