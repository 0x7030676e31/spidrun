import { area, dot, INK, line } from "./shapes";

export type RhoMood =
    | "happy"
    | "waving"
    | "running"
    | "cheer"
    | "proud"
    | "thinking"
    | "worried"
    | "sleepy"
    | "angry";

export const GLINT = "#fff5df";
export const FUR = "#edab5c";
export const SHADE = "#bc733d";
export const EAR = "#f3a18a";
export const CREAM = "#ffe4b9";
export const BLUSH = "#f0866b";
export const GREEN: Band = { face: "#58cc02", shade: "#328a10", pi: "#efffcf" };
const RED: Band = { face: "#ff3d1f", shade: "#b5210c", pi: "#ffe3d6" };

export const BODY =
    "M60 26C82 26 98 37 102 55C107 75 99 92 85 99C73 105 48 105 35 99C20 92 13 74 18 55C22 37 39 26 60 26Z";
export const HEADBAND =
    "M20.6 47.5C41 36 79 36 99.4 47.5L100.5 50L101.5 53L102.35 56.5C80 46 40 46 17.6 56.5L18.2 54L19.5 50Z";
export const BELLY =
    "M29 77C29 70 36 67 44 68C51 68 55 74 60 74C65 74 70 68 77 68C86 67 92 71 91 78C90 93 77 101 60 101C43 101 30 93 29 77Z";
export const NOSE = "M55.5 69.8Q60 68.5 64.5 69.8L61.3 73.3Q60 74.4 58.7 73.3Z";
/** The ends of the headband, the darker one first. */
export const KNOT = [
    "M98 49C104 44 110 42 116.5 42.5L112.5 47L117 50.5C110 52.5 104 53.5 98 54Z",
    "M98 53C105 54 111 58 114 64L109 63L110 68.5C104 65.5 100 61.5 97 58Z",
] as const;
export const PI = "M55 41.5Q60 40.7 66 41.5M57.8 41.2L57.1 45M63.3 41.2V44Q63.3 45 64.5 44.8";
/** The headband with its darker lower edge. Rho gets wider on the way down, so this one ends further out. */
export const BAND_EDGE =
    "M20.6 47.5C41 36 79 36 99.4 47.5L100.5 50L101.5 53L102.35 56.5L102.85 59.1C80 48.6 40 48.6 17.1 59.1L17.6 56.5L18.2 54L19.5 50Z";

const ear = (x: number): string => dot(x, 34.5, 12.5, SHADE) + dot(x, 32, 12, FUR) + dot(x, 32.5, 6.4, EAR);

const eye = (x: number, y: number, ry: number): string =>
    `<ellipse cx="${x}" cy="${y}" rx="5.6" ry="${ry}" fill="${INK}"/><circle cx="${x + 1.5}" cy="${y - 2}" r="1.6" fill="${GLINT}"/>`;

const eyes = (dx = 0, dy = 0, ry = 6): string =>
    `<g data-eyes>${eye(46 + dx, 62 + dy, ry)}${eye(74 + dx, 62 + dy, ry)}</g>`;

/** The shadow drops straight down whatever way the paw turns. */
const paw = (x: number, y: number, angle: number): string =>
    `<ellipse rx="8.4" ry="5" fill="${SHADE}" transform="translate(${x} ${y + 2.2}) rotate(${angle})"/><ellipse rx="8" ry="4.7" fill="${FUR}" transform="translate(${x} ${y}) rotate(${angle})"/>`;

/** A raised arm grows from behind the body, so only the part outside it shows. */
const arm = (d: string, x: number, y: number, angle: number): string =>
    line(d, 11, SHADE) + line(d, 8.4, FUR) + paw(x, y, angle);

/** A paw in front of him, or a raised arm behind him. */
interface Limb {
    front?: string;
    behind?: string;
}

/** The same in every mood, out at his side, so nothing he holds gets in front of his face. */
export const HOLDING = paw(21, 84, -24);

export interface Band {
    face: string;
    shade: string;
    pi: string;
    /** Several colors side by side in place of `face`, from his right ear to his left. */
    stripes?: readonly string[];
}

/** A point on the upper or the lower edge of the headband, `k` of the way across. */
function edgeAt(k: number, [end, bend, left, inner]: readonly [number, number, number, number]): string {
    const [a, b, c, d] = [(1 - k) ** 3, 3 * k * (1 - k) ** 2, 3 * k ** 2 * (1 - k), k ** 3];
    const x = a * left + b * inner + c * (120 - inner) + d * (120 - left);

    return `${x.toFixed(2)} ${((a + d) * end + (b + c) * bend).toFixed(2)}`;
}

const UPPER = [47.5, 36, 20.6, 41] as const;
const LOWER = [56.5, 46, 17.6, 40] as const;

/** The band's two ends, from its upper edge down, as `HEADBAND` has them. */
const RIGHT_END = ["100.5 50", "101.5 53"] as const;
const LEFT_END = ["18.2 54", "19.5 50"] as const;

/** Each goes on under the ones after it, so nothing shows between two of them. */
function stripesOf(colors: readonly string[]): string {
    return colors
        .map((color, i) => {
            const across = Array.from(
                { length: 13 },
                (_, k) => (i + (k / 12) * (colors.length - i)) / colors.length,
            );
            const upper = across.map((k) => edgeAt(k, UPPER));
            const lower = across.map((k) => edgeAt(k, LOWER)).reverse();

            return area(`M${[...upper, ...RIGHT_END, ...lower, ...(i ? [] : LEFT_END)].join("L")}Z`, color);
        })
        .join("");
}

const bandArt = (band: Band): string =>
    [
        area(BAND_EDGE, band.shade),
        band.stripes ? stripesOf(band.stripes) : area(HEADBAND, band.face),
        line(PI, 1.7, band.pi),
        `<ellipse cx="99.6" cy="51.6" rx="3.6" ry="4.6" fill="${band.shade}"/>`,
    ].join("");

/** What Rho has on, as drawings that fit him standing. */
export interface Costume {
    head?: string;
    eyes?: string;
    neck?: string;
    /** Behind his body. */
    back?: string;
    /** In the paw at the left of the picture, drawn for `HOLDING`. */
    paw?: string;
    /** Its color, also when a mood has one of its own, or null for none. */
    band?: Band | null;
}

interface Mood {
    face: string;
    /** What his paw at the left of the picture does while it's empty. */
    left: Limb;
    right: Limb;
    around?: string;
    band?: Band;
}

const MOODS: Record<RhoMood, Mood> = {
    happy: {
        face: eyes() + line("M54 77Q60 83 66 76.5", 2.7),
        left: { front: paw(36, 85, 44) },
        right: { front: paw(84, 85, 136) },
    },
    waving: {
        face: eyes(1, -1) + area("M53 76Q60 90 67 76Z", INK),
        left: { front: paw(37, 85, 44) },
        right: { behind: arm("M93 75C103 69 109 59 110 48", 110, 46, 70) },
    },
    running: {
        face: eyes(1.5, 0, 5) + line("M39 53L50 55M71 55L82 53M55 77Q61 80 67 75", 2.9),
        left: { front: paw(37, 86, 16) },
        right: { front: paw(80, 85, -31) },
    },
    thinking: {
        face: eyes(1.5, -2) + line("M56 78Q61 76 65 78", 2.5),
        left: { front: paw(37, 86, 46) },
        right: { front: paw(73, 86, -31) },
    },
    worried: {
        face: eyes(0, 1) + line("M39 56.5L49 52.5M71 52.5L81 56.5M52 79Q56 75.5 60 78.3Q64 81 68 77", 2.7),
        left: { front: paw(47, 87, 30) },
        right: { front: paw(73, 87, 150) },
    },
    sleepy: {
        face:
            line("M40 64Q46 67 52 63M68 63Q74 67 80 64", 3) +
            `<ellipse cx="60" cy="78.6" rx="3.3" ry="3.5" fill="${INK}"/>`,
        left: { front: paw(37, 86, 42) },
        right: { front: paw(83, 86, 138) },
    },
    angry: {
        face: eyes(0, 1, 5) + line("M38 52L51 57M69 57L82 52M53 80Q60 75 67 80", 3.3),
        left: { front: paw(52, 91, 20) },
        right: { front: paw(68, 90, 158) },
        band: RED,
    },
    proud: {
        face: line("M40 63Q46 67 52 63M68 63Q74 67 80 63", 3.3) + line("M53 76Q60 84 67 76"),
        left: { front: paw(36, 85, 44) },
        right: { front: paw(84, 85, 136) },
    },
    cheer: {
        face:
            line("M40 64Q46 56 52 64M68 64Q74 56 80 64", 3.3) +
            area("M51 76Q60 93 69 76Z", INK) +
            area("M56 84Q60 81 64 84Q60 88 56 84Z", EAR),
        around:
            area("M15 22l1.5 4.5L21 28l-4.5 1.5L15 34l-1.5-4.5L9 28l4.5-1.5Z", "#ffb629") +
            area("M103 12l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2Z", "#8f87ee") +
            '<circle cx="34" cy="9" r="2.4" fill="#ff866f"/>',
        left: { behind: arm("M27 74C17 68 11 58 11 47", 11, 45, 78) },
        right: { behind: arm("M93 74C103 68 109 58 109 47", 109, 45, 102) },
    },
};

const FEET = `<ellipse cx="43" cy="101" rx="10.5" ry="5.5" fill="${SHADE}"/><ellipse cx="77" cy="101" rx="10.5" ry="5.5" fill="${SHADE}"/>`;
const RUNNING_FEET =
    area("M44 97C39 94 33 97 30 103C29 107 34 109 40 106L50 101Z", SHADE) +
    area("M76 94C81 92 88 93 92 96C95 99 91 102 86 102L73 100Z", SHADE);

/** What goes inside Rho's `<svg viewBox="0 0 120 120">`, for the app and the public pages alike. */
export function rhoArt(mood: RhoMood, costume: Costume = {}): string {
    const { face, left, right, around = "", band: own = GREEN } = MOODS[mood];
    const { head = "", eyes: glasses = "", neck = "", back = "", paw: held, band = own } = costume;
    // The paw closes over what it holds.
    const limbs: Limb[] = [held ? { front: held + HOLDING } : left, right];
    const front = limbs.map((limb) => limb.front ?? "").join("");
    const behind = limbs.map((limb) => limb.behind ?? "").join("");
    const running = mood === "running";

    return [
        '<ellipse cx="60" cy="108" rx="31" ry="4" fill="rgb(17 23 27 / 23%)"/>',
        around,
        running ? `<g opacity="0.55">${line("M7 72H16M4 82H14", 3, "var(--dim)")}</g>` : "",
        running ? `<g transform="translate(${held ? 1 : -4} 0) rotate(7 60 68)">` : "<g>",
        back,
        ear(27) + ear(93),
        band ? area(KNOT[0], band.shade) + area(KNOT[1], band.face) : "",
        running ? RUNNING_FEET : FEET,
        behind,
        area(BODY, SHADE, 'transform="translate(0 3)"') + area(BODY, FUR),
        area(BELLY, CREAM),
        `<g opacity="0.55" fill="${BLUSH}"><ellipse cx="38.5" cy="74.5" rx="4.4" ry="2.5"/><ellipse cx="81.5" cy="74.5" rx="4.4" ry="2.5"/></g>`,
        area(NOSE, INK),
        band ? bandArt(band) : "",
        face + glasses + neck + head + front,
        "</g>",
    ].join("");
}
