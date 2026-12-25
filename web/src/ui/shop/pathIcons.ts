import type { ItemFor, ItemId } from "@spidrun/core";

import { area, dot, line } from "../shapes";
import { raised } from "./rhoThings";

const ground = (color: string): string => `<path d="M0 0H120V80H0Z" fill="${color}"/>`;
const ellipse = (x: number, y: number, rx: number, ry: number, color: string): string =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
const nodes = [
    [53, 65],
    [69, 43],
    [54, 22],
] as const;
const trail =
    line("M53 65C38 53 83 54 69 43S41 34 54 22", 4, "#d8c99a") +
    nodes.map(([x, y]) => ellipse(x, y + 3, 8, 6, "#3f9400") + ellipse(x, y, 8, 6, "#58cc02")).join("");
const scene = (color: string, things: string): string => ground(color) + things + trail;
const bush = (x: number, y: number): string =>
    `<g transform="translate(${x} ${y})">${raised(
        "M-14 3C-20-4-12-10-7-7C-8-19 9-20 10-9C20-9 22 5 12 6H-10Z",
        "#387c58",
        "#285b44",
    )}</g>`;
const tree = (x: number, color: string): string =>
    line(`M${x} 40V61`, 6, "#9c603e") +
    raised(
        `M${x - 13} 39C${x - 26} 21 ${x - 9} 12 ${x} 18C${x + 10} 7 ${x + 27} 25 ${x + 14} 39Z`,
        color,
        "#a84032",
        3,
    );
const pine = (x: number, y: number): string =>
    `<g transform="translate(${x} ${y})">${line("M0 0V31", 5, "#8c7869")}${raised(
        "M0-12L12 4H7L17 18H-17L-7 4H-12Z",
        "#e4f6ff",
        "#99c9df",
        3,
    )}${area("M-7 4H7L10 8H-10ZM-12 18H12L15 22H-15Z", "#3d8d94")}</g>`;
const rock = (x: number, y: number): string =>
    raised(`M${x - 10} ${y}L${x - 5} ${y - 10}H${x + 4}L${x + 12} ${y}Z`, "#566171", "#343e50");
const star = (x: number, y: number): string =>
    area(
        `M${x} ${y - 4}L${x + 1} ${y - 1}L${x + 4} ${y}L${x + 1} ${y + 1}L${x} ${y + 4}L${x - 1} ${y + 1}L${x - 4} ${y}L${x - 1} ${y - 1}Z`,
        "#d6b8ff",
    );

/** Small views of what is behind the path, 120 wide and 80 high. */
const PATH_ICONS: Record<ItemFor<"path">, string> = {
    "path-meadow": scene(
        "#203e36",
        bush(20, 23) +
            bush(99, 55) +
            [
                [23, 58],
                [32, 63],
                [94, 19],
            ]
                .map(([x = 0, y = 0]) => dot(x, y, 4, "#fff0c9") + dot(x, y, 1.8, "#ffbd50"))
                .join(""),
    ),
    "path-beach": scene(
        "#243e48",
        area("M0 54Q20 42 39 61L34 80H0Z", "#bfa36e") +
            line("M22 48Q26 29 20 19", 6, "#a17a4b") +
            area(
                "M20 20Q5 7 3 26Q11 19 20 23Q5 24 10 36Q16 26 23 25Q37 35 38 25Q34 16 22 20Q32 8 39 18Q32 9 23 15Z",
                "#419477",
            ) +
            line("M100 58V42M100 51L91 47V40M101 51L109 45V38", 5, "#e77e6e") +
            raised("M88 18Q96 7 104 18L99 25H93Z", "#ffd19a", "#c98e62"),
    ),
    "path-city": scene(
        "#202c42",
        raised("M7 25Q7 21 11 21H32V59H7Z", "#526688", "#34435f") +
            raised("M89 34H114V67H89Z", "#435674", "#2e3c56") +
            area(
                "M12 28H18V36H12ZM23 28H29V36H23ZM12 42H18V50H12ZM23 42H29V50H23ZM94 41H100V49H94ZM104 41H110V49H104ZM98 56H105V67H98Z",
                "#ffd475",
            ),
    ),
    "path-space": scene(
        "#191f38",
        dot(23, 25, 12, "#9462d4") +
            ellipse(23, 28, 20, 5, "#c9a0ff") +
            area("M11 23Q23 11 35 23Z", "#9462d4") +
            dot(100, 57, 9, "#7144b4") +
            star(96, 17) +
            star(17, 62) +
            star(110, 30),
    ),
    "path-autumn": scene(
        "#422a2c",
        tree(22, "#ef6842") +
            tree(101, "#edab39") +
            raised("M25 67V58H31V67Z", "#ffe1b7", "#b89478") +
            raised("M17 59Q28 40 39 59Z", "#ef6842", "#a84032") +
            dot(27, 54, 2, "#ffe1b7"),
    ),
    "path-snow": scene(
        "#20364e",
        pine(21, 28) +
            pine(103, 14) +
            dot(97, 64, 11, "#a2cada") +
            dot(97, 62, 11, "#e4f6ff") +
            dot(97, 48, 8, "#e4f6ff") +
            area("M94 49L84 51L94 53Z", "#f79d46") +
            dot(99, 46, 1.6, "#354e68") +
            line("M91 56H104", 4, "#ec6c70"),
    ),
    "path-desert": scene(
        "#453240",
        area("M0 61Q25 37 43 65L40 80H0ZM82 76Q101 48 120 62V80H82Z", "#98684f") +
            line("M20 55V21M20 40H10V30M20 34H30V24", 7, "#52a47a") +
            raised("M86 46V23Q100 8 114 23V46H105V27Q100 21 95 27V46Z", "#d39867", "#996449"),
    ),
    "path-volcano": scene(
        "#2b2028",
        raised("M79 46L90 13Q100 18 109 13L120 46Z", "#665260", "#40333f") +
            area("M90 13Q100 18 109 13L112 24L105 22L103 34L98 31L97 21L87 25Z", "#ff7541") +
            line("M99 8L96 3M108 7L112 2", 3, "#ffb347") +
            rock(20, 29) +
            rock(23, 65) +
            line("M89 63L95 59L100 65L110 62", 4, "#ef5939"),
    ),
};

const ICONS: ReadonlyMap<string, string> = new Map(Object.entries(PATH_ICONS));

export const pathIcon = (id: ItemId): string => ICONS.get(id) ?? "";
