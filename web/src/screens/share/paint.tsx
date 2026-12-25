import type { PiDigits, Worn } from "@spidrun/core";

import { blend, css, rgbOf, WHITE } from "../../lib/color";
import { heatOf } from "../../lib/heat";
import { engrave, fontsReady, pictureOf } from "../../lib/picture";
import { PARTY_INKS } from "../../lib/piDay";
import { Gem } from "../../ui/Gem";
import { Medal } from "../../ui/Medal";
import { rhoArt } from "../../ui/rhoArt";
import { panelBehind, type ShareLook } from "../../ui/shop/shareLooks";
import { costumeOf } from "../../ui/wearArt";
import { LAYERS } from "../streak/flame";
import type { Art, Card } from "./card";

export const WIDE = 1080;
/** Room for one line of text. */
export const STRIP = 96;
const SMALLEST = 26;
/** Of each other, so a line of digits is never crowded. */
const ROW = 1.62;
const [ROOMY, TIGHT] = [30, 9];
/** The first circle, next to the size of what it is around. */
const FIRST_RING = 1.27;
/** How much a drawing has to stand out from its ground for digits to go behind it, of 441 at most. */
const DRAWN = 80;
/** The same for land and sea, how thick they are at least, and how far above the panel they can begin, in px. */
const [LAND, DEEP, HIGHEST] = [24, 10, 240];
/** Of the panel, in px. */
const [EDGE, SIDE] = [10, 60];

export const PARTS = ["name", "line", "facts", "address"] as const;
export type Part = (typeof PARTS)[number];

export const heightOf = (isTall: boolean): number => (isTall ? 1920 : 1080);

/** Where things stand, from the top. Every word is on the panel, which begins at `floor`, and nothing else is. */
export function placesOf({ isNumber }: Pick<Card, "isNumber">, isTall: boolean) {
    const floor = isTall ? 1160 : 620;
    const radius = isTall ? 310 : 240;
    const scale = isTall ? 1.24 : 1;
    const big = floor + 124 * scale;
    const line = big + (isNumber ? 120 : 110) * scale;
    const foot = heightOf(isTall) - (isTall ? 170 : 64);
    const parts: Record<Part, number> = { line, facts: line + 60 * scale, name: foot, address: foot };

    // Rho's feet are this far under his middle.
    return { floor, radius, scale, middle: floor - radius * 0.86, big, parts };
}

function sheetOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext("2d");

    if (!g) {
        throw new Error("this browser has no canvas to draw on");
    }

    g.textAlign = "center";
    g.textBaseline = "middle";

    return [canvas, g];
}

interface Fitted {
    said: string;
    wide: number;
}

interface Words {
    size: number;
    weight: number;
    ink: string;
    face?: string;
    room?: number;
}

/** Sets the font smaller until the text fits, and cuts the text only when it still doesn't. */
function fit(g: CanvasRenderingContext2D, text: string, words: Omit<Words, "ink">): Fitted {
    const { size, weight, face = "Nunito, sans-serif", room = WIDE - 120 } = words;
    const wide = (said: string): number => g.measureText(said).width;
    let now = size;
    g.font = `${weight} ${now}px ${face}`;

    while (wide(text) > room && now > SMALLEST) {
        now -= 2;
        g.font = `${weight} ${now}px ${face}`;
    }

    const letters = [...text];
    let said = text;

    while (wide(said) > room && letters.length > 1) {
        letters.pop();
        said = `${letters.join("").trimEnd()}…`;
    }

    return { said, wide: wide(said) };
}

/** In the middle of the picture. */
function write(g: CanvasRenderingContext2D, text: string, y: number, words: Words): void {
    const { said } = fit(g, text, words);
    g.fillStyle = words.ink;
    g.fillText(said, WIDE / 2, y);
}

interface Rings {
    lit: HTMLCanvasElement;
    dim: HTMLCanvasElement;
}

/** Whether a digit of this size would touch something that is drawn on a background from the shop. */
function drawnOn(
    ground: CanvasRenderingContext2D,
    { ground: hex, hasLand, frame = 0 }: ShareLook,
    floor: number,
): (x: number, y: number, size: number) => boolean {
    const { data } = ground.getImageData(0, 0, WIDE, floor);
    const color = rgbOf(hex);
    const within = (n: number, end: number): number => Math.min(end - 1, Math.max(0, Math.round(n)));
    const standsOut = (x: number, y: number): number =>
        Math.hypot(...color.map((one, i) => one - (data[4 * (y * WIDE + x) + i] ?? 0)));

    /** In each column, where land or sea begins. Digits set behind it. */
    const horizon = Array.from({ length: WIDE }, (_, x) => {
        let thick = 0;

        for (let y = floor - HIGHEST; hasLand && y < floor; y++) {
            thick = standsOut(x, y) > LAND ? thick + 1 : 0;

            if (thick === DEEP) {
                return y - DEEP;
            }
        }

        return floor;
    });

    const corners = [
        [0, 0],
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
    ] as const;

    return (x, y, size) =>
        corners.some(([right, down]) => {
            const [column, row] = [within(x + size * right, WIDE), within(y + size * down, floor)];

            const isOutside = Math.min(column, WIDE - column, row) < frame;

            return isOutside || row > (horizon[column] ?? floor) || standsOut(column, row) > DRAWN;
        });
}

/**
 * The places of digits this close together, on circles from around the middle out to every edge. They rise from the
 * panel at the left, go over the top and set at the right, so digits never hang upside down and each one can be seen.
 */
function* ringPlaces(card: Card, isTall: boolean, pitch: number) {
    const { middle, radius, floor } = placesOf(card, isTall);
    const far = Math.hypot(WIDE / 2, middle);

    for (let ring = radius * FIRST_RING; ring < far; ring += pitch * ROW) {
        const down = Math.acos(Math.max(-1, (middle - floor + pitch * 0.7) / ring));
        const many = Math.floor((2 * down * ring) / pitch);

        for (let i = 0; i <= many; i++) {
            const angle = (2 * i - many) * (pitch / ring / 2);
            const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
            const [x, y] = [WIDE / 2 + ring * sin, middle - ring * cos];

            if (x > -pitch / 2 && x < WIDE + pitch / 2 && y > -pitch / 2) {
                yield { sin, cos, x, y };
            }
        }
    }
}

/** Circles of pi. As many digits as a run reached are lit, and they get finer so that all of them fit. */
function ringsOf(card: Card, isTall: boolean, pi: PiDigits, ground: CanvasRenderingContext2D): Rings {
    const [lit, on] = sheetOf(WIDE, heightOf(isTall));
    const [dim, off] = sheetOf(WIDE, heightOf(isTall));
    const reached = card.lit ?? 0;

    const isDrawn = card.behind && drawnOn(ground, card.behind, placesOf(card, isTall).floor);
    const placesFor = (pitch: number) =>
        [...ringPlaces(card, isTall, pitch)].filter(({ x, y }) => !isDrawn?.(x, y, pitch * 0.6));

    let pitch = ROOMY;
    let places = placesFor(pitch);

    while (pitch > TIGHT && places.length < reached) {
        pitch--;
        places = placesFor(pitch);
    }

    const weak = card.isParty ? (card.lit === null ? 0.7 : 0.35) : card.lit === null ? 0.2 : 0.13;

    for (const g of [on, off]) {
        g.fillStyle = "#fff";
        g.font = `800 ${Math.round(pitch * 1.18)}px 'JetBrains Mono', monospace`;
    }

    off.globalAlpha = weak;

    for (const [i, { sin, cos, x, y }] of places.entries()) {
        const g = i < reached ? on : off;

        if (card.isParty) {
            g.fillStyle = PARTY_INKS[i % PARTY_INKS.length] ?? "#fff";
        }

        g.setTransform(cos, sin, -sin, cos, x, y);
        g.fillText(String(pi.at((i % pi.length) + 1)), 0, 0);
    }

    return { lit, dim };
}

/** How the big line is written. */
const bigWords = ({ isNumber, bigInk }: Card, scale: number): Words =>
    isNumber
        ? { size: 176 * scale, weight: 800, ink: bigInk, face: "'JetBrains Mono', monospace" }
        : { size: 128 * scale, weight: 1000, ink: bigInk };

/** Makes everything that is drawn on it one color. */
function tinted(source: HTMLCanvasElement, ink: string): HTMLCanvasElement {
    const [canvas, g] = sheetOf(source.width, source.height);
    g.fillStyle = ink;
    g.fillRect(0, 0, source.width, source.height);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(source, 0, 0);

    return canvas;
}

function drawFlame(g: CanvasRenderingContext2D, days: number, y: number, radius: number): void {
    g.save();
    g.translate(WIDE / 2 - radius * 0.94, y - radius * 1.16);
    g.scale(radius / 106, radius / 106);

    for (const [i, path] of LAYERS.entries()) {
        const shades = heatOf(days).paint[i] ?? [];
        const fill = g.createLinearGradient(0, 10, 0, 236);

        for (const [at, shade] of shades.entries()) {
            fill.addColorStop(at / Math.max(1, shades.length - 1), shade);
        }

        g.fillStyle = fill;
        g.fill(new Path2D(path));
    }

    g.restore();
}

async function drawArt(
    g: CanvasRenderingContext2D,
    art: Art,
    y: number,
    radius: number,
    worn: Worn,
): Promise<void> {
    const size = radius * 2.24;
    const gem = radius * 1.66;

    switch (art.kind) {
        case "flame":
            // It stands on the panel, as Rho does.
            drawFlame(g, art.days, y - radius * 0.03, radius * 0.83);
            break;
        case "medals": {
            const [best = "bronze", ...others] = [...art.medals].reverse();
            const sides = [others[1], others[0]].flatMap((medal, i) =>
                medal ? { medal, x: (i * 2 - 1) * radius * 0.72, wide: radius } : [],
            );
            const all = [
                ...sides,
                { medal: best, x: sides.length === 1 ? -radius * 0.4 : 0, wide: radius * 1.6 },
            ];

            for (const { medal, x, wide } of all) {
                const picture = await pictureOf(() => <Medal medal={medal} />, 700);
                g.drawImage(picture, WIDE / 2 + x - wide / 2, y + radius * 0.7 - wide, wide, wide);
            }

            break;
        }
        case "gem":
            g.drawImage(
                await pictureOf(() => <Gem level={art.level} />, 800),
                WIDE / 2 - gem / 2,
                y - gem / 2,
                gem,
                gem,
            );
            engrave(g, art.level, WIDE / 2, y, gem);
            break;
        case "rho": {
            // A balloon he holds up needs room above him.
            const unit = size / 120;
            const picture = await pictureOf(
                () => <svg viewBox="-24 -42 168 168" innerHTML={rhoArt(art.mood, costumeOf(worn))} />,
                1100,
            );
            g.drawImage(picture, WIDE / 2 - 84 * unit, y - 102 * unit, 168 * unit, 168 * unit);
        }
    }
}

/** The upper and the lower half of a picture as they are, and what is missing between them drawn longer. */
async function drawBehind(g: CanvasRenderingContext2D, file: string, height: number): Promise<void> {
    const picture = new Image();
    picture.src = file;
    await picture.decode();

    const { naturalWidth: wide, naturalHeight: high } = picture;
    const scale = WIDE / wide;
    const half = Math.min(height, high * scale) / 2;
    const from = (y: number, tall: number, to: number, toTall: number): void =>
        g.drawImage(picture, 0, y, wide, tall, 0, to, WIDE, toTall);

    if (height > 2 * half) {
        from(high / 2 - 40, 80, half - 1, height - 2 * half + 2);
    }

    from(0, half / scale, 0, half);
    from(high - half / scale, half / scale, height - half, half);
}

const panelOf = ({ ink, ground, behind }: Card): { face: string; edge: string } =>
    behind ? panelBehind(behind) : { face: ground, edge: ink };

/** Draws the cards of one sheet. Turning thousands of digits is the slow part, so cards of other colors share them. */
export function painter(pi: PiDigits, worn: Worn) {
    const rings = new Map<string, Rings>();

    const ringsFor = (card: Card, isTall: boolean, ground: CanvasRenderingContext2D): Rings => {
        const key = `${isTall} ${card.behind?.file}`;
        const known = rings.get(key) ?? ringsOf(card, isTall, pi, ground);
        rings.set(key, known);

        return known;
    };

    /** Everything that isn't text a player can change: the ground, the digits, the picture, the panel and the big line. */
    const back = async (card: Card, isTall: boolean): Promise<HTMLCanvasElement> => {
        await fontsReady();

        const height = heightOf(isTall);
        const [canvas, g] = sheetOf(WIDE, height);
        const { middle, radius, floor, scale, big } = placesOf(card, isTall);
        const ink = rgbOf(card.ink);
        const { behind } = card;

        if (behind) {
            await drawBehind(g, behind.file, floor);
        } else {
            g.fillStyle = css(blend(rgbOf(card.ground), ink, 0.2));
            g.fillRect(0, 0, WIDE, floor);
        }

        const { lit, dim } = ringsFor(card, isTall, g);
        g.drawImage(behind ? tinted(dim, behind.ink) : dim, 0, 0);

        if (card.lit !== null) {
            const shade = behind ? rgbOf(behind.ink) : WHITE;
            g.drawImage(card.isParty ? lit : tinted(lit, css(blend(ink, shade, 0.35))), 0, 0);
        }

        const { face, edge } = panelOf(card);
        g.fillStyle = face;
        g.fillRect(0, floor, WIDE, height - floor);
        g.fillStyle = edge;
        g.fillRect(0, floor, WIDE, EDGE);

        await drawArt(g, card.art, middle, radius, worn);
        write(g, card.big, big, bigWords(card, scale));

        return canvas;
    };

    const whole = async (card: Card, isTall: boolean): Promise<Blob> => {
        const canvas = await back(card, isTall);
        const g = canvas.getContext("2d");
        const { parts } = placesOf(card, isTall);

        for (const part of PARTS) {
            if (saysOf(card, part)) {
                g?.drawImage(strip(card, part, isTall), 0, parts[part] - STRIP / 2);
            }
        }

        return new Promise((resolve, reject) =>
            canvas.toBlob(
                (blob) => (blob ? resolve(blob) : reject(new Error("the picture is empty"))),
                "image/png",
            ),
        );
    };

    return { back, whole };
}

export type Painter = ReturnType<typeof painter>;

/** What a line of the card says; empty when it isn't there. The same words need no new drawing. */
export function saysOf(card: Card, part: Part): string {
    return part === "address" ? (card.hasLink ? `${card.lead}spidrun.com` : "") : card[part];
}

/** The name and the address share the lowest line. Alone, either is in the middle of it. */
export const isAtSide = (card: Card, part: Part): boolean =>
    (part === "name" || part === "address") && card.name !== "" && card.hasLink;

/** The words on a plain ground. */
const PLAIN = { ink: "#fff", soft: "rgb(255 255 255 / 74%)", link: "#58cc02" } as const;

/** One line of text on a clear strip, so it can come and go without the rest being drawn again. */
export function strip(card: Card, part: Part, isTall: boolean): HTMLCanvasElement {
    const [canvas, g] = sheetOf(WIDE, STRIP);
    const { scale } = placesOf(card, isTall);
    const y = STRIP / 2;
    const { ink, soft, link } = card.behind ?? PLAIN;
    const address = [
        [card.lead, ink],
        ["s", link],
        ["pi", ink],
        ["drun.com", link],
    ] as const;
    const said = address.map(([text]) => text).join("");
    const foot = { size: 40 * scale, weight: 1000 };

    switch (part) {
        case "line":
            write(g, card.line, y, { size: 52 * scale, weight: 900, ink });
            break;
        case "facts":
            write(g, card.facts, y, { size: 37 * scale, weight: 800, ink: soft });
            break;
        case "name": {
            if (!isAtSide(card, part)) {
                write(g, card.name, y, { ...foot, ink });
                break;
            }

            const { wide } = fit(g, said, foot);
            const own = fit(g, card.name, { ...foot, room: WIDE - 2 * SIDE - 40 - wide });
            g.textAlign = "left";
            g.fillStyle = ink;
            g.fillText(own.said, SIDE, y);
            break;
        }
        case "address": {
            const { wide } = fit(g, said, foot);
            let x = isAtSide(card, part) ? WIDE - SIDE - wide : (WIDE - wide) / 2;
            g.textAlign = "left";

            for (const [text, shade] of address) {
                g.fillStyle = shade;
                g.fillText(text, x, y);
                x += g.measureText(text).width;
            }
        }
    }

    return canvas;
}
