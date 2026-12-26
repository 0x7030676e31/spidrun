import type { PiDigits, Worn } from "@spidrun/core";

import { blend, css, isLight, rgbOf, WHITE } from "../../lib/color";
import { heatOf } from "../../lib/heat";
import { engrave, fontsReady, pictureOf } from "../../lib/picture";
import { Bunting } from "../../ui/Bunting";
import { Gem } from "../../ui/Gem";
import { Medal } from "../../ui/Medal";
import { type Costume, rhoArt } from "../../ui/rhoArt";
import { type Plate, plateIn, plateOn, type ShareLook, skyOf } from "../../ui/shop/shareLooks";
import { costumeOf, PARTY_HAT } from "../../ui/wearArt";
import { LAYERS } from "../streak/flame";
import type { Art, Card } from "./card";
import { drawCircles } from "./circles";
import { drawLight } from "./light";

export const WIDE = 1080;
/** Room for one line of text. */
export const STRIP = 96;
const SMALLEST = 26;
/** How high the flags of Pi Day are over the whole width. */
const BUNTING = 150;
/** The plate with the words: how far it is from the edges, its corners, its border and how thick it is, in px. */
const [OUTSIDE, CORNER, BORDER, THICK] = [64, 44, 8, 14];
/** From the edge of the picture to the words that stand at a side, in px. */
const SIDE = OUTSIDE + 44;

export const PARTS = ["name", "line", "facts", "address"] as const;
export type Part = (typeof PARTS)[number];

export const heightOf = (isTall: boolean): number => (isTall ? 1920 : 1080);

/** Where things stand, from the top. Every word is on the plate, from `floor` to `end`, and nothing else is. */
export function placesOf({ isNumber }: Pick<Card, "isNumber">, isTall: boolean) {
    const floor = isTall ? 1130 : 572;
    const radius = isTall ? 310 : 240;
    const scale = isTall ? 1.24 : 1;
    const end = isTall ? 1690 : 1014;
    const big = floor + 122 * scale;
    const line = big + (isNumber ? 116 : 108) * scale;
    const foot = end - 60 * scale;
    const parts: Record<Part, number> = { line, facts: line + 58 * scale, name: foot, address: foot };

    // Rho's feet are this far under his middle.
    return { floor, end, radius, scale, middle: floor - radius * 0.86, big, parts };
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
    const { size, weight, face = "Nunito, sans-serif", room = WIDE - 2 * SIDE } = words;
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

/** Lets the page move on between two parts of the work. */
const rest = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

/** A drawing in white, in another color. */
function tinted(layer: HTMLCanvasElement, color: string): HTMLCanvasElement {
    const [canvas, g] = sheetOf(layer.width, layer.height);
    g.drawImage(layer, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, layer.width, layer.height);

    return canvas;
}

/** How the big line is written. */
const bigWords = ({ isNumber, bigInk }: Card, scale: number): Words =>
    isNumber
        ? { size: 176 * scale, weight: 800, ink: bigInk, face: "'JetBrains Mono', monospace" }
        : { size: 128 * scale, weight: 1000, ink: bigInk };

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
    costume: Costume,
): Promise<void> {
    const size = radius * 2.24;
    const gem = radius * 1.66;

    switch (art.kind) {
        case "flame":
            // It stands on the plate, as Rho does.
            drawFlame(g, art.days, y - radius * 0.03, radius * 0.83);
            break;
        case "medals": {
            const [best = "bronze", ...others] = [...art.medals].reverse();
            // Two of them are in the middle together.
            const aside = others.length === 1 ? radius * 0.27 : 0;
            const sides = [others[1], others[0]].flatMap((medal, i) =>
                medal ? { medal, x: (i * 2 - 1) * radius * 0.72 - aside, wide: radius } : [],
            );
            const all = [...sides, { medal: best, x: -aside, wide: radius * 1.6 }];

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
                () => <svg viewBox="-24 -42 168 168" innerHTML={rhoArt(art.mood, costume)} />,
                1100,
            );
            g.drawImage(picture, WIDE / 2 - 84 * unit, y - 102 * unit, 168 * unit, 168 * unit);
        }
    }
}

/**
 * The upper and the lower half of a background as they are, and what is missing between them drawn longer. What stands
 * on the ground ends with the plate's upper edge, and the ground goes on under it.
 */
async function drawBehind(
    g: CanvasRenderingContext2D,
    { land, endsAtPlate }: ShareLook,
    file: string,
    floor: number,
): Promise<void> {
    const whole = g.canvas.height;
    const height = land || endsAtPlate ? floor + 30 : whole;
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

    if (height === whole) {
        return;
    }

    if (land) {
        g.fillStyle = land;
        g.fillRect(0, height - 4, WIDE, whole - height + 4);
    } else {
        // From where nothing but the ground is drawn.
        const tall = (whole - height) / scale;
        from((high - tall) / 2, tall, height - 1, whole - height + 1);
    }
}

const plateOf = ({ ink, ground, behind }: Card): Plate => (behind ? plateOn(behind) : plateIn(ink, ground));

function drawPlate(
    g: CanvasRenderingContext2D,
    { face, edge, low }: Plate,
    floor: number,
    end: number,
): void {
    const plate = (color: string, inset: number, down: number): void => {
        g.fillStyle = color;
        g.beginPath();
        g.roundRect(
            OUTSIDE + inset,
            floor + inset + down,
            WIDE - 2 * (OUTSIDE + inset),
            end - floor - 2 * inset,
            CORNER - inset,
        );
        g.fill();
    };

    plate(low, 0, THICK);
    plate(edge, 0, 0);
    plate(face, BORDER, 0);
}

/** What only a new drawing of everything but the lines can change. */
export const lookOf = ({ ink, ground, bigInk, behind }: Card): string =>
    [ink, ground, bigInk, behind?.file].join();

/** Keeps what was made for each key. What went wrong is made again. */
function keeper<T>() {
    const kept = new Map<string, Promise<T>>();

    return (key: string, make: () => Promise<T>): Promise<T> => {
        const made = kept.get(key) ?? make();
        kept.set(key, made);
        made.catch(() => kept.delete(key));

        return made;
    };
}

/** Draws the pictures of one sheet, each of them and what they have in common only once. */
export function painter(pi: PiDigits, worn: Worn) {
    const layerFor = keeper<HTMLCanvasElement>();
    const backFor = keeper<HTMLCanvasElement>();
    let last: { key: string; picture: Promise<Blob> } | null = null;

    const layer = (
        key: string,
        isTall: boolean,
        draw: (g: CanvasRenderingContext2D) => void | Promise<void>,
    ): Promise<HTMLCanvasElement> =>
        layerFor(`${key} ${isTall}`, async () => {
            const [canvas, g] = sheetOf(WIDE, heightOf(isTall));
            await draw(g);
            await rest();

            return canvas;
        });

    /** The circles of pi: the digits typed in color, and dots for those to come. A frame has none under it. */
    const drawPi = async (g: CanvasRenderingContext2D, card: Card, isTall: boolean): Promise<void> => {
        const { ink, ground, behind } = card;
        const { middle, scale } = placesOf({ isNumber: true }, isTall);
        const circles = (what: "digits" | "dots") =>
            layer(what, isTall, (on) => drawCircles(on, pi, what, card, { x: WIDE / 2, y: middle, scale }));
        const [dots, digits] = [await circles("dots"), await circles("digits")];
        const isPale = isLight(rgbOf(behind?.ground ?? ground));
        const frame = behind?.frame ?? 0;

        g.save();
        g.beginPath();
        g.rect(frame, frame, WIDE - 2 * frame, g.canvas.height - 2 * frame);
        g.clip();
        g.globalAlpha = isPale ? 0.85 : 1;
        g.drawImage(tinted(dots, behind?.ink ?? css(blend(rgbOf(ink), WHITE, 0.6))), 0, 0);
        g.drawImage(tinted(digits, behind?.link ?? css(blend(rgbOf(ink), WHITE, 0.15))), 0, 0);
        g.restore();
    };

    const drawBack = async (card: Card, isTall: boolean): Promise<HTMLCanvasElement> => {
        await fontsReady();

        const height = heightOf(isTall);
        const [canvas, g] = sheetOf(WIDE, height);
        const { middle, radius, floor, end, scale, big } = placesOf(card, isTall);
        const { behind, art, isParty } = card;

        if (behind) {
            await drawBehind(g, behind, behind.file, floor);
        } else {
            g.fillStyle = skyOf(card.ink, card.ground);
            g.fillRect(0, 0, WIDE, height);
        }

        drawLight(g, card, { x: WIDE / 2, y: middle, scale });
        await drawPi(g, card, isTall);

        if (behind) {
            const front = await layer(behind.front, isTall, (on) =>
                drawBehind(on, behind, behind.front, floor),
            );
            g.drawImage(front, 0, 0);
        }

        if (isParty) {
            g.drawImage(await pictureOf(() => <Bunting />, WIDE, BUNTING), 0, 0, WIDE, BUNTING);
        }

        drawPlate(g, plateOf(card), floor, end);
        const drawn = await layer(`${JSON.stringify(art)} ${isParty}`, isTall, (on) =>
            drawArt(on, art, middle, radius, { ...costumeOf(worn), ...(isParty ? PARTY_HAT : {}) }),
        );
        g.drawImage(drawn, 0, 0);
        write(g, card.big, big, bigWords(card, scale));

        return canvas;
    };

    /** Everything that isn't text a player can change: the ground, the digits, the picture, the plate and the big line. */
    const back = (card: Card, isTall: boolean): Promise<HTMLCanvasElement> =>
        backFor(`${isTall} ${lookOf(card)}`, () => drawBack(card, isTall));

    const drawWhole = async (card: Card, isTall: boolean): Promise<Blob> => {
        const ground = await back(card, isTall);
        const [canvas, g] = sheetOf(WIDE, ground.height);
        const { parts } = placesOf(card, isTall);
        g.drawImage(ground, 0, 0);

        for (const part of PARTS) {
            if (saysOf(card, part)) {
                g.drawImage(strip(card, part, isTall), 0, parts[part] - STRIP / 2);
            }
        }

        return new Promise((resolve, reject) =>
            canvas.toBlob(
                (blob) => (blob ? resolve(blob) : reject(new Error("the picture is empty"))),
                "image/png",
            ),
        );
    };

    /** As it will be sent. The last one is kept, so it can be made before anyone asks for it. */
    const whole = (card: Card, isTall: boolean): Promise<Blob> => {
        const key = [isTall, lookOf(card), ...PARTS.map((part) => saysOf(card, part))].join("\n");

        if (last?.key !== key) {
            const picture = drawWhole(card, isTall);
            last = { key, picture };
            picture.catch(() => {
                last = null;
            });
        }

        return last.picture;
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

/** What color the lines are written in. */
export const inkOf = ({ behind }: Card): string => (behind ?? PLAIN).ink;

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
