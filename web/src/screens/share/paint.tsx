import type { PiDigits, Worn } from "@spidrun/core";

import { blend, css, type Rgb, rgbOf, WHITE } from "../../lib/color";
import { heatOf } from "../../lib/heat";
import { engrave, fontsReady, pictureOf } from "../../lib/picture";
import { PARTY_INKS } from "../../lib/piDay";
import { part, smooth } from "../../lib/timeline";
import { Gem } from "../../ui/Gem";
import { Medal } from "../../ui/Medal";
import { rhoArt } from "../../ui/rhoArt";
import { costumeOf } from "../../ui/wearArt";
import { LAYERS } from "../streak/flame";
import type { Art, Card } from "./card";

export const WIDE = 1080;
const FULL = Math.PI * 2;
/** Room for one line of text. */
export const STRIP = 96;
const SMALLEST = 26;
/** Of each other, so a line of digits is never crowded. */
const ROW = 1.62;
const TURNS_FROM = 1.32;
const [ROOMY, TIGHT] = [30, 9];
/** How far from words digits begin to show, and how much further they are all there, in px. */
const [CLEAR, SOFT] = [22, 110];
/** How strong the farthest circle is next to the first one. */
const FAINTEST = 0.55;
/** How much a drawing has to stand out from its ground for digits to go behind it, of 441 at most. */
const DRAWN = 42;
/** The name at the top. */
const NAME = { size: 46, weight: 900, room: WIDE - 360 } as const;

export const PARTS = ["name", "line", "facts", "address"] as const;
export type Part = (typeof PARTS)[number];

export const heightOf = (isTall: boolean): number => (isTall ? 1920 : 1080);

/** Where things stand, from the top. */
export function placesOf({ isNumber, behind }: Pick<Card, "isNumber" | "behind">, isTall: boolean) {
    const middle = isTall ? 760 : 400;
    const radius = isTall ? 250 : 200;
    const big = middle + radius + (isTall ? 190 : 130);
    const line = big + (isNumber ? 132 : 112);
    const parts: Record<Part, number> = {
        name: isTall ? 150 : 74,
        line,
        facts: line + 74,
        address: heightOf(isTall) - (isTall ? 130 : behind ? 78 : 62),
    };

    return { middle, radius, big, parts };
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
    high: number;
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

    return { said, wide: wide(said), high: now };
}

/** In the middle of the picture. */
function write(g: CanvasRenderingContext2D, text: string, y: number, words: Words): void {
    const { said } = fit(g, text, words);
    g.fillStyle = words.ink;
    g.fillText(said, WIDE / 2, y);
}

/** Words that digits make room for, half as wide and as high as they are. */
interface Room {
    y: number;
    wide: number;
    high: number;
}

/** How much of a digit is there, from 0 to 1, so close to the words. */
function besides({ y: at, wide, high }: Room, x: number, y: number): number {
    const away = Math.hypot(Math.max(0, Math.abs(x - WIDE / 2) - wide), Math.max(0, Math.abs(y - at) - high));

    return smooth(part(away, CLEAR, SOFT));
}

/** The room for a name grows in steps of so many px to each side, or every typed letter would need new circles. */
const STEP = 60;
let ruler: CanvasRenderingContext2D | undefined;

/** How much room the name needs to each side, 0 without one. */
export function nameRoom({ name }: Pick<Card, "name">): number {
    if (name === "") {
        return 0;
    }

    ruler ??= sheetOf(1, 1)[1];

    return STEP * Math.ceil(fit(ruler, name, NAME).wide / 2 / STEP);
}

interface Rings {
    lit: HTMLCanvasElement;
    dim: HTMLCanvasElement;
}

/** How many digits fit in circles this close together. */
function roomIn(pitch: number, first: number, far: number): number {
    let sum = 0;

    for (let radius = first; radius < far; radius += pitch * ROW) {
        sum += Math.floor((FULL * radius) / pitch);
    }

    return sum;
}

/** Whether something is drawn here on a background from the shop, for a digit of this size. */
function drawnOn(
    ground: CanvasRenderingContext2D,
    color: Rgb,
    size: number,
): (x: number, y: number) => boolean {
    const { width, height } = ground.canvas;
    const { data } = ground.getImageData(0, 0, width, height);
    const isDrawn = (x: number, y: number): boolean => {
        const column = Math.min(width - 1, Math.max(0, Math.round(x)));
        const row = Math.min(height - 1, Math.max(0, Math.round(y)));
        const at = 4 * (row * width + column);

        return Math.hypot(...color.map((one, i) => one - (data[at + i] ?? 0))) > DRAWN;
    };
    const corners = [
        [0, 0],
        [-size, -size],
        [size, -size],
        [-size, size],
        [size, size],
    ] as const;

    return (x, y) => corners.some(([right, down]) => isDrawn(x + right, y + down));
}

/**
 * Circles of pi from the middle out to every edge. The ones a run reached are lit, and they get finer so that all of
 * them fit. Digits are always whole: they get fainter next to words and go behind what is drawn on the ground.
 */
function ringsOf(card: Card, isTall: boolean, pi: PiDigits, ground: CanvasRenderingContext2D): Rings {
    const { middle, radius, big, parts } = placesOf(card, isTall);
    const height = heightOf(isTall);
    const [lit, on] = sheetOf(WIDE, height);
    const [dim, off] = sheetOf(WIDE, height);
    const reached = Math.min(card.lit ?? 0, pi.length);
    const first = radius * TURNS_FROM;
    const far = Math.hypot(WIDE / 2, Math.max(middle, height - middle)) + 40;
    let pitch = ROOMY;

    // Some of each circle is off the card.
    while (pitch > TIGHT && roomIn(pitch, first, far) * 0.62 < reached) {
        pitch--;
    }

    const number = fit(on, card.big, bigWords(card));
    const rooms: Room[] = [{ y: big, wide: number.wide / 2, high: number.high * 0.36 }];
    const beside = nameRoom(card);

    if (beside > 0) {
        rooms.push({ y: parts.name, wide: beside, high: NAME.size * 0.36 });
    }

    const isDrawn = card.behind && drawnOn(ground, rgbOf(card.behind.ground), pitch * 0.6);
    /** The smaller words stand on calm ground. */
    const calm = middle + radius * 1.02 - 40;
    const strong = 0.82;
    const weak = card.isParty ? (card.lit === null ? 0.6 : 0.3) : card.lit === null ? 0.13 : 0.07;

    for (const g of [on, off]) {
        g.fillStyle = "#fff";
        g.font = `800 ${Math.round(pitch * 1.18)}px 'JetBrains Mono', monospace`;
    }

    let position = 0;

    for (let ring = first; ring < far; ring += pitch * ROW) {
        const many = Math.floor((FULL * ring) / pitch);
        const faint = 1 - (1 - FAINTEST) * part(ring, first, far - first);

        for (let i = 0; i < many; i++) {
            position++;
            const angle = (i / many) * FULL;
            const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
            const [x, y] = [WIDE / 2 + ring * sin, middle - ring * cos];

            if (x < -20 || x > WIDE + 20 || y < -20 || y > height + 20) {
                continue;
            }

            const there = rooms.reduce(
                (much, room) => much * besides(room, x, y),
                faint * (1 - part(y, calm, 210)),
            );

            if (there < 0.03 || isDrawn?.(x, y)) {
                continue;
            }

            const isLit = position <= reached;
            const g = isLit ? on : off;

            if (card.isParty) {
                g.fillStyle = PARTY_INKS[position % PARTY_INKS.length] ?? "#fff";
            }

            g.globalAlpha = (isLit ? strong : weak) * there;
            g.setTransform(cos, sin, -sin, cos, x, y);
            g.fillText(String(pi.at(((position - 1) % pi.length) + 1)), 0, 0);
        }
    }

    return { lit, dim };
}

/** How the big line is written. */
const bigWords = ({ isNumber, bigInk }: Card): Words =>
    isNumber
        ? { size: 190, weight: 800, ink: bigInk, face: "'JetBrains Mono', monospace" }
        : { size: 132, weight: 1000, ink: bigInk };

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

    switch (art.kind) {
        case "flame":
            drawFlame(g, art.days, y, radius);
            break;
        case "medals": {
            const wide = radius * (art.medals.length === 1 ? 2 : 1.35);

            for (const [i, medal] of art.medals.entries()) {
                const x = WIDE / 2 + (i - (art.medals.length - 1) / 2) * wide * 0.98;
                const picture = await pictureOf(() => <Medal medal={medal} />, 700);
                g.drawImage(picture, x - wide / 2, y - wide / 2, wide, wide);
            }

            break;
        }
        case "gem":
            g.drawImage(
                await pictureOf(() => <Gem level={art.level} />, 800),
                WIDE / 2 - size / 2,
                y - size / 2,
                size,
                size,
            );
            engrave(g, art.level, WIDE / 2, y, size);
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

/** Draws the cards of one sheet. Turning thousands of digits is the slow part, so cards of other colors share them. */
export function painter(pi: PiDigits, worn: Worn) {
    const rings = new Map<string, Rings>();
    let beside = 0;

    const ringsFor = (card: Card, isTall: boolean, ground: CanvasRenderingContext2D): Rings => {
        if (beside !== nameRoom(card)) {
            beside = nameRoom(card);
            rings.clear();
        }

        const key = `${isTall} ${card.behind?.file}`;
        const known = rings.get(key) ?? ringsOf(card, isTall, pi, ground);
        rings.set(key, known);

        return known;
    };

    /** Everything that isn't text a player can change: the ground, the digits, the picture and the big line. */
    const back = async (card: Card, isTall: boolean): Promise<HTMLCanvasElement> => {
        await fontsReady();

        const height = heightOf(isTall);
        const [canvas, g] = sheetOf(WIDE, height);
        const { middle, radius, big } = placesOf(card, isTall);
        const x = WIDE / 2;
        const ink = rgbOf(card.ink);
        const ground = rgbOf(card.ground);
        const { behind } = card;

        if (behind) {
            await drawBehind(g, behind.file, height);
        } else {
            const light = g.createRadialGradient(x, middle, 0, x, middle, height * 0.62);
            light.addColorStop(0, css(blend(ground, ink, card.lit === null ? 0.58 : 0.3)));
            light.addColorStop(1, css(ground));
            g.fillStyle = css(ground);
            g.fillRect(0, 0, WIDE, height);
            g.fillStyle = light;
            g.fillRect(0, 0, WIDE, height);
        }

        const { lit, dim } = ringsFor(card, isTall, g);
        g.drawImage(behind ? tinted(dim, behind.ink) : dim, 0, 0);

        if (card.lit !== null) {
            const shade = behind ? rgbOf(behind.ink) : WHITE;
            g.drawImage(card.isParty ? lit : tinted(lit, css(blend(ink, shade, 0.35))), 0, 0);
        }

        const halo = g.createRadialGradient(x, middle, radius * 0.5, x, middle, radius * 1.4);
        halo.addColorStop(0, css(ink, 0.42));
        halo.addColorStop(1, css(ink, 0));
        g.fillStyle = halo;
        g.fillRect(x - radius * 1.4, middle - radius * 1.4, radius * 2.8, radius * 2.8);

        await drawArt(g, card.art, middle, radius, worn);
        write(g, card.big, big, bigWords(card));

        return canvas;
    };

    const whole = async (card: Card, isTall: boolean): Promise<Blob> => {
        const canvas = await back(card, isTall);
        const g = canvas.getContext("2d");
        const { parts } = placesOf(card, isTall);

        for (const part of PARTS) {
            if (saysOf(card, part)) {
                g?.drawImage(strip(card, part), 0, parts[part] - STRIP / 2);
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

/** The words on a plain ground. */
const PLAIN = { ink: "#fff", soft: "rgb(255 255 255 / 74%)", link: "#58cc02" } as const;

/** One line of text on a clear strip, so it can come and go without the rest being drawn again. */
export function strip(card: Card, part: Part): HTMLCanvasElement {
    const [canvas, g] = sheetOf(WIDE, STRIP);
    const y = STRIP / 2;
    const { ink, soft, link } = card.behind ?? PLAIN;

    switch (part) {
        case "name":
            write(g, card.name, y, { ...NAME, ink });
            break;
        case "line":
            write(g, card.line, y, { size: 52, weight: 900, ink });
            break;
        case "facts":
            write(g, card.facts, y, { size: 38, weight: 800, ink: soft });
            break;
        case "address": {
            const words = [
                [card.lead, ink],
                ["s", link],
                ["pi", ink],
                ["drun.com", link],
            ] as const;
            g.font = "1000 44px Nunito, sans-serif";
            g.textAlign = "left";
            let x = (WIDE - words.reduce((sum, [text]) => sum + g.measureText(text).width, 0)) / 2;

            for (const [text, shade] of words) {
                g.fillStyle = shade;
                g.fillText(text, x, y);
                x += g.measureText(text).width;
            }
        }
    }

    return canvas;
}
