import type { PiDigits, Worn } from "@spidrun/core";
import type { JSX } from "solid-js";
import { render } from "solid-js/web";

import { blend, css, rgbOf, WHITE } from "../../lib/color";
import { heatOf } from "../../lib/heat";
import { PARTY_INKS } from "../../lib/piDay";
import { Gem } from "../../ui/Gem";
import { ENGRAVING } from "../../ui/gemArt";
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

export const PARTS = ["name", "line", "facts", "address"] as const;
export type Part = (typeof PARTS)[number];

export const heightOf = (isTall: boolean): number => (isTall ? 1920 : 1080);

/** Where things stand, from the top. */
export function placesOf({ isNumber }: Pick<Card, "isNumber">, isTall: boolean) {
    const middle = isTall ? 760 : 400;
    const radius = isTall ? 250 : 200;
    const big = middle + radius + (isTall ? 190 : 130);
    const line = big + (isNumber ? 132 : 112);
    const parts: Record<Part, number> = {
        name: isTall ? 150 : 74,
        line,
        facts: line + 74,
        address: heightOf(isTall) - (isTall ? 130 : 62),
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

export const fontsReady = (): Promise<unknown> =>
    Promise.all(["1000 100px Nunito", "800 100px 'JetBrains Mono'"].map((font) => document.fonts.load(font)));

interface Words {
    size: number;
    weight: number;
    ink: string;
    face?: string;
    room?: number;
}

/** In the middle, smaller until it fits, and cut only when it still doesn't. Returns how wide it became. */
function write(g: CanvasRenderingContext2D, text: string, y: number, words: Words): number {
    const { size, weight, ink, face = "Nunito, sans-serif", room = WIDE - 120 } = words;
    const wide = (said: string): number => g.measureText(said).width;
    let now = size;
    g.fillStyle = ink;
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

    g.fillText(said, WIDE / 2, y);

    return wide(said);
}

/** A drawing of the app as a picture. What the page's own styles do to it doesn't reach that far. */
async function pictureOf(art: () => JSX.Element, size: number): Promise<HTMLImageElement> {
    const box = document.createElement("div");
    const dispose = render(art, box);
    const svg = box.querySelector("svg");
    const picture = new Image();

    if (svg) {
        for (const text of svg.querySelectorAll("text")) {
            text.remove();
        }

        svg.setAttribute("width", String(size));
        svg.setAttribute("height", String(size));
        picture.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    }

    dispose();
    await picture.decode();

    return picture;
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

/**
 * Circles of pi from the middle out. The ones a run reached are lit, and they get finer so that all of them fit. Turning
 * thousands of digits is the slow part of a card, so it is done once for each shape and only colored after that.
 */
function ringsOf(card: Card, isTall: boolean, pi: PiDigits): Rings {
    const { middle, radius } = placesOf(card, isTall);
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

    on.globalAlpha = 0.82;
    off.globalAlpha = card.isParty ? (card.lit === null ? 0.6 : 0.3) : card.lit === null ? 0.13 : 0.07;

    for (const g of [on, off]) {
        g.fillStyle = "#fff";
        g.font = `800 ${Math.round(pitch * 1.18)}px 'JetBrains Mono', monospace`;
    }

    let position = 0;

    for (let ring = first; ring < far; ring += pitch * ROW) {
        const many = Math.floor((FULL * ring) / pitch);

        for (let i = 0; i < many; i++) {
            position++;
            const angle = (i / many) * FULL;
            const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
            const [x, y] = [WIDE / 2 + ring * sin, middle - ring * cos];

            if (x < -20 || x > WIDE + 20 || y < -20 || y > height + 20) {
                continue;
            }

            const g = position <= reached ? on : off;

            if (card.isParty) {
                g.fillStyle = PARTY_INKS[position % PARTY_INKS.length] ?? "#fff";
            }

            g.setTransform(cos, sin, -sin, cos, x, y);
            g.fillText(String(pi.at(((position - 1) % pi.length) + 1)), 0, 0);
        }
    }

    return { lit, dim };
}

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

function engrave(g: CanvasRenderingContext2D, level: number, y: number, size: number): void {
    const unit = size / 64;
    const text = String(level);
    g.font = `900 ${Math.min(ENGRAVING.maxSize, ENGRAVING.width / text.length) * unit}px Nunito, sans-serif`;
    // A light edge first, then the number itself.
    g.fillStyle = ENGRAVING.lip;
    g.fillText(text, WIDE / 2, y + (ENGRAVING.depth - 1) * unit);
    g.fillStyle = ENGRAVING.ink;
    g.fillText(text, WIDE / 2, y - unit);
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
            engrave(g, art.level, y, size);
            break;
        case "rho":
            g.drawImage(
                await pictureOf(
                    () => <svg viewBox="0 0 120 120" innerHTML={rhoArt(art.mood, costumeOf(worn))} />,
                    800,
                ),
                WIDE / 2 - size / 2,
                y - size / 2,
                size,
                size,
            );
    }
}

/** Draws the cards of one sheet. What several of them share is drawn once. */
export function painter(pi: PiDigits, worn: Worn) {
    const rings = new Map<boolean, Rings>();

    const ringsFor = (card: Card, isTall: boolean): Rings => {
        const known = rings.get(isTall) ?? ringsOf(card, isTall, pi);
        rings.set(isTall, known);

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
        g.fillStyle = css(ground);
        g.fillRect(0, 0, WIDE, height);

        const light = g.createRadialGradient(x, middle, 0, x, middle, height * 0.62);
        light.addColorStop(0, css(blend(ground, ink, card.lit === null ? 0.58 : 0.3)));
        light.addColorStop(1, css(ground));
        g.fillStyle = light;
        g.fillRect(0, 0, WIDE, height);

        const { lit, dim } = ringsFor(card, isTall);
        g.drawImage(dim, 0, 0);

        if (card.lit !== null) {
            g.drawImage(card.isParty ? lit : tinted(lit, css(blend(ink, WHITE, 0.35))), 0, 0);
        }

        // The words stand on calm ground.
        const top = middle + radius * 1.02;
        const calm = g.createLinearGradient(0, top - 40, 0, top + 170);
        calm.addColorStop(0, css(ground, 0));
        calm.addColorStop(1, css(ground, 0.92));
        g.fillStyle = calm;
        g.fillRect(0, top - 40, WIDE, height - top + 40);

        const halo = g.createRadialGradient(x, middle, radius * 0.5, x, middle, radius * 1.4);
        halo.addColorStop(0, css(ink, 0.42));
        halo.addColorStop(1, css(ink, 0));
        g.fillStyle = halo;
        g.fillRect(x - radius * 1.4, middle - radius * 1.4, radius * 2.8, radius * 2.8);

        await drawArt(g, card.art, middle, radius, worn);
        write(
            g,
            card.big,
            big,
            card.isNumber
                ? { size: 190, weight: 800, ink: card.bigInk, face: "'JetBrains Mono', monospace" }
                : { size: 132, weight: 1000, ink: card.bigInk },
        );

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

/** One line of text on a clear strip, so it can come and go without the rest being drawn again. */
export function strip(card: Card, part: Part): HTMLCanvasElement {
    const [canvas, g] = sheetOf(WIDE, STRIP);
    const y = STRIP / 2;

    switch (part) {
        case "name": {
            const room = WIDE - 260;
            g.font = "900 44px Nunito, sans-serif";
            const wide = Math.min(g.measureText(card.name).width, room) + 76;
            g.fillStyle = "rgb(6 10 14 / 62%)";
            g.beginPath();
            g.roundRect((WIDE - wide) / 2, y - 42, wide, 84, 42);
            g.fill();
            write(g, card.name, y + 2, { size: 44, weight: 900, ink: "#fff", room });
            break;
        }
        case "line":
            write(g, card.line, y, { size: 52, weight: 900, ink: "#fff" });
            break;
        case "facts":
            write(g, card.facts, y, { size: 38, weight: 800, ink: "rgb(255 255 255 / 74%)" });
            break;
        case "address": {
            const words = [
                [card.lead, "#fff"],
                ["s", "#58cc02"],
                ["pi", "#fff"],
                ["drun.com", "#58cc02"],
            ] as const;
            g.font = "1000 44px Nunito, sans-serif";
            g.textAlign = "left";
            let x = (WIDE - words.reduce((sum, [text]) => sum + g.measureText(text).width, 0)) / 2;

            for (const [text, ink] of words) {
                g.fillStyle = ink;
                g.fillText(text, x, y);
                x += g.measureText(text).width;
            }
        }
    }

    return canvas;
}
