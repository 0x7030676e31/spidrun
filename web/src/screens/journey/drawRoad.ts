import { count } from "../../lib/format";
import { clamp, hump, mix, oval, soft } from "../../ui/rhoRig";
import type { Land } from "./lands";
import { TALL, type Way } from "./way";

type Pen = CanvasRenderingContext2D;

const GO = "#58cc02";
const GO_EDGE = "#3f9a00";
/** Half as wide as the road and its green part. In px at a scale of 1, as everything here. */
const ROAD = 10.5;
const DONE = 5.6;
/** What a letter is as wide as, and all numbers on the map are set in. */
const NUMBERS = "900 1px Nunito, sans-serif";

const fontOf = (size: number): string => NUMBERS.replace("1px", `${size}px`);

function box(c: Pen, x: number, y: number, width: number, height: number, round: number): void {
    c.beginPath();
    c.roundRect(x, y, width, height, Math.min(round, height / 2));
    c.fill();
}

function write(c: Pen, text: string, x: number, y: number, size: number, color: string): void {
    c.font = fontOf(size);
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillStyle = color;
    c.fillText(text, x, y);
}

/** A stretch of the road, as wide on both sides of its middle however it bends. */
function ribbon(c: Pen, way: Way, from: number, to: number, half: number, down = 0): void {
    const pieces = Math.max(2, Math.ceil((to - from) * 260));
    const back: [number, number][] = [];
    c.beginPath();

    for (let i = 0; i <= pieces; i++) {
        const { x, y, scale, acrossX, acrossY } = way.along(mix(from, to, i / pieces));
        const [dx, dy] = [acrossX * half * scale, acrossY * half * scale];
        c.lineTo(x + dx, y + dy + down * scale);
        back.push([x - dx, y - dy + down * scale]);
    }

    for (const [x, y] of back.reverse()) {
        c.lineTo(x, y);
    }

    c.closePath();
    c.fill();
}

function round(c: Pen, way: Way, far: number, radius: number): void {
    const { x, y, scale } = way.along(far);
    c.beginPath();
    c.arc(x, y, radius * scale, 0, 7);
    c.fill();
}

/** A part of the road in one color, with round ends. */
export function stripe(c: Pen, way: Way, from: number, to: number, color: string): void {
    if (to > from) {
        c.fillStyle = color;
        ribbon(c, way, from, to, DONE);
        round(c, way, from, DONE);
        round(c, way, to, DONE);
    }
}

/** Two colors as one, `k` of the second. */
function blend(first: string, second: string, k: number): string {
    const parts = (color: string): number[] =>
        [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));
    const other = parts(second);

    return `rgb(${parts(first).map((part, i) => Math.round(mix(part, other[i] ?? part, k)))})`;
}

/** The land and its road, green up to so far along it. From `faint` on, that green is only a trace. */
export function drawLand(c: Pen, way: Way, art: HTMLImageElement | null, done: number, faint = done): void {
    const { trip, frame, end } = way;
    const [face, edge, mark] = trip.land.road;

    if (art) {
        c.save();

        if (trip.isFlipped) {
            c.translate(2 * frame.x + frame.size, 0);
            c.scale(-1, 1);
        }

        c.drawImage(art, frame.x, frame.y, frame.size, TALL * frame.size);
        c.restore();
    }

    const [wide, high] = [31 * end.scale, 11.5 * end.scale];
    oval(c, end.x, end.y + 3 * end.scale, wide, high, edge);
    c.fillStyle = edge;
    ribbon(c, way, 0, 1, ROAD, 3);
    c.fillStyle = face;
    ribbon(c, way, 0, 1, ROAD);
    oval(c, end.x, end.y, wide, high, face);

    // Marks on the way still to go, as far apart everywhere.
    c.fillStyle = mark;

    for (let far = 0.09; far < 0.93; far += 0.032) {
        if (far > done) {
            round(c, way, far, 1.9);
        }
    }

    if (faint < done) {
        stripe(c, way, 0, done, blend(GO, face, 0.6));
    }

    stripe(c, way, 0, Math.min(done, faint), GO);
}

type StoneLook = "ahead" | "next" | "passed";

const STONES: Record<StoneLook, readonly [face: string, edge: string, ink: string]> = {
    ahead: ["#33434d", "#1b262d", "#eef3f6"],
    next: ["#ffffff", "#aebcc5", "#27343b"],
    passed: [GO, GO_EDGE, "#ffffff"],
};

/** How far a stop gives way under him. */
export const SINK = 3;

interface Stone {
    label: string;
    look: StoneLook;
    /** How far it gives way under Rho, from 0 to 1. */
    pressed: number;
    /** 1 is its own size. */
    grown: number;
    /** From 0 to 1. */
    clear: number;
    /** How much of its tick is there, from 0 to 1. */
    ticked: number;
}

function drawStone(c: Pen, x: number, y: number, scale: number, stone: Stone): void {
    const { label, look, pressed, grown, clear, ticked } = stone;
    const [face, edge, ink] = STONES[look];
    const isPassed = look === "passed";
    c.font = fontOf(13);
    const wide = isPassed ? 27 : Math.max(31, c.measureText(label).width + 15);
    const high = isPassed ? 24 : 25;
    const low = SINK * pressed;

    c.save();
    c.translate(x, y);
    c.scale(scale * grown, scale * grown);
    c.globalAlpha = clear;
    c.fillStyle = edge;
    box(c, -wide / 2, -high / 2 + SINK, wide, high, 13);
    c.fillStyle = face;
    box(c, -wide / 2, -high / 2 + low, wide, high, 13);

    if (isPassed) {
        c.strokeStyle = ink;
        c.lineWidth = 3.4;
        c.lineCap = "round";
        c.lineJoin = "round";
        c.setLineDash([20 * ticked, 20]);
        c.beginPath();
        c.moveTo(-5.4, 0.4 + low);
        c.lineTo(-1.6, 4 + low);
        c.lineTo(5.6, -3.8 + low);
        c.stroke();
    } else {
        write(c, label, 0, 4.7 + low, 13, ink);
    }

    c.restore();
}

interface Stops {
    /** Where Rho is, in digits, and how high over the road. */
    digits: number;
    lift: number;
    /** How much he is walking, from 0 to 1. */
    go: number;
    /** How far the player has got, which can be further. */
    best: number;
    /** How much each stop has turned green since he landed on it, from 0 to 1. */
    popped: (stop: number) => number;
    /** Where the light on the road is, if one runs. */
    light: number | null;
}

/** The stops lie on the road and never move. They are green once Rho was on them. */
export function drawStops(c: Pen, way: Way, { digits, lift, go, best, popped, light }: Stops): void {
    const rho = way.spotOf(digits);
    const { stops, goal } = way.trip;
    const next = stops.find((stop) => stop > best || popped(stop) === 0);
    const isUp = lift > 0;

    for (const stop of stops) {
        const { x, y, scale } = way.spotOf(stop);
        const look: StoneLook =
            stop <= best && popped(stop) > 0 ? "passed" : stop === next ? "next" : "ahead";
        const label = count(stop);
        const [aside, down] = [Math.abs(x - rho.x), y - rho.y];
        // A number he covers in part while he stands there would read as another one.
        const isBehind =
            !isUp && popped(stop) > 0 && look !== "passed" && down < 12 && down > -7 - 48 * rho.scale;
        const room = aside - 23 * rho.scale - 4.1 * label.length * scale;
        const glow = light === null ? 0 : hump((light - way.farOf(stop)) / 0.13);

        drawStone(c, x, y - 1.5 * scale, scale * (look === "next" ? 1.1 : 1), {
            label,
            look,
            pressed: isUp || digits >= goal ? 0 : soft(1.6 - Math.hypot(aside, down) / (17 * scale)),
            grown: 1 + 0.16 * Math.max(glow, hump(popped(stop))),
            clear: isBehind ? mix(clamp(1 + room / 8), 1, go) : 1,
            ticked: soft(popped(stop) * 1.4 - 0.2),
        });
    }
}

/** A number that rises over Rho on a stone of its own and is gone again, `k` from 0 to 1. */
export function drawNote(c: Pen, text: string, x: number, y: number, scale: number, k: number): void {
    const [come, leave] = [soft(k / 0.18), soft((k - 0.76) / 0.24)];
    const [face, edge, ink] = STONES.passed;
    c.save();
    c.globalAlpha = come * (1 - leave);
    c.translate(x, y - scale * (13 + 6 * come + 5 * leave));
    c.scale(scale * mix(0.7, 1, come), scale * mix(0.7, 1, come));
    c.font = fontOf(15);
    const wide = c.measureText(text).width + 19;
    c.fillStyle = edge;
    box(c, -wide / 2, -11, wide, 27, 14);
    c.fillStyle = face;
    box(c, -wide / 2, -13.5, wide, 27, 14);
    write(c, text, 0, 5.3, 15, ink);
    c.restore();
}

/** A ring on the ground that grows and is gone, `k` from 0 to 1. */
export function drawRing(c: Pen, x: number, y: number, scale: number, k: number): void {
    const size = (16 + 30 * (1 - (1 - k) ** 2)) * scale;
    c.globalAlpha = 1 - k;
    c.strokeStyle = "#d9ffb0";
    c.lineWidth = 5 * scale * (1 - k) + 0.5;
    c.beginPath();
    c.ellipse(x, y, size, 0.5 * size, 0, 0, 7);
    c.stroke();
    c.globalAlpha = 1;
}

const PRINT = 4;
const prints = new Map<string, { picture: HTMLCanvasElement; wide: number }>();

/** A number as a picture, so that it can bend with the cloth. */
function printOf(text: string): { picture: HTMLCanvasElement; wide: number } {
    const known = prints.get(text);

    if (known) {
        return known;
    }

    const picture = document.createElement("canvas");
    const c = picture.getContext("2d") as Pen;
    c.font = fontOf(15);
    const wide = Math.ceil(c.measureText(text).width) + 2;
    picture.width = wide * PRINT;
    picture.height = 20 * PRINT;
    c.scale(PRINT, PRINT);
    write(c, text, wide / 2, 15.5, 15, "#fff");
    const print = { picture, wide };

    // Not before the font is there.
    if (document.fonts.check(fontOf(15))) {
        prints.set(text, print);
    }

    return print;
}

export interface FlagPose {
    /** In radians. */
    tilt: number;
    /** How far the wave in the cloth has run, in radians, and how much stronger than at rest it is. */
    wave: number;
    wild: number;
    /** How far it was carried from where it stands. In px. */
    x: number;
    y: number;
}

/** Where it is held, over its foot. */
export const GRIP = 28;

/** The flag at the goal. `number` is written on it. */
export function drawFlag(c: Pen, x: number, y: number, scale: number, pose: FlagPose, number?: number): void {
    const print = number === undefined ? null : printOf(count(number));
    const wide = print ? Math.max(40, print.wide + 17) : 30;
    const high = 1.5 + 0.9 * pose.wild;
    /** Still at the pole and freest at the far end. One wave fits on it. */
    const sway = (k: number): number => high * Math.min(1, k * 1.8) * Math.sin(k * 5.6 - pose.wave);

    const cloth = (top: number, bottom: number, color: string): void => {
        c.fillStyle = color;
        c.beginPath();

        for (let i = 0; i <= 24; i++) {
            c.lineTo(1.5 + (wide * i) / 24, top + sway(i / 24));
        }

        for (let i = 24; i >= 0; i--) {
            c.lineTo(1.5 + (wide * i) / 24, bottom + sway(i / 24));
        }

        c.closePath();
        c.fill();
    };

    const pole = (at: number, width: number, color: string): void => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(at, -1);
        c.lineTo(at, -56);
        c.stroke();
    };

    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    oval(c, 1, 0, 8, 2.8, "rgb(8 14 18 / .3)");
    c.translate(pose.x / scale, pose.y / scale - GRIP);
    c.rotate(pose.tilt);
    c.translate(0, GRIP);
    pole(0, 4.4, "#8d9ca5");
    pole(-0.6, 2.2, "#dbe4ea");
    oval(c, 0, -57, 3.4, 3.4, "#ffc21a");
    cloth(-54, -28.5, "#b52a43");
    cloth(-54, -31.5, "#ec465f");

    if (print) {
        const left = 1.5 + (wide - print.wide) / 2;
        const slice = 0.5;

        for (let at = 0; at < print.wide; at += slice) {
            const down = sway((left + at + slice / 2 - 1.5) / wide);
            c.drawImage(
                print.picture,
                at * PRINT,
                0,
                slice * PRINT,
                20 * PRINT,
                left + at,
                -52.9 + down,
                slice + 0.12,
                20,
            );
        }
    }

    c.restore();
}

/** The same every time for the same numbers, from 0 to 1. */
function chance(i: number, which = 0): number {
    const value = Math.sin(i * 91.7 + which * 47.3 + 3.1) * 43758.5;

    return value - Math.floor(value);
}

/** A little life in the air. `time` is in seconds. */
export function drawAir(
    c: Pen,
    { air: [kind, color] }: Land,
    width: number,
    height: number,
    time: number,
): void {
    c.fillStyle = color;

    for (let i = 0; i < (kind === "snow" ? 18 : 8); i++) {
        const [a, b, own] = [chance(i), chance(i, 1), chance(i, 2)];
        let [x, y, shown] = [a * width, b * height, 0.5];

        if (kind === "snow") {
            y = ((b + time * (0.02 + 0.02 * own)) % 1) * height;
            x += 12 * Math.sin(time * 0.6 + i);
        } else if (kind === "leaf") {
            y = ((b + time * 0.026 * (0.6 + own)) % 1) * height;
            x = ((a + 0.05 * Math.sin(time * 0.8 + i * 2)) % 1) * width;
            shown = 0.8;
        } else if (kind === "ember") {
            y = (1 - ((b + time * 0.03 * (0.5 + own)) % 1)) * height;
            x += 9 * Math.sin(time + i);
            shown = 0.7 * clamp((y / height) * 1.6);
        } else if (kind === "twinkle") {
            shown = 0.6 * Math.max(0, Math.sin(time * 1.1 + i * 1.9));
        } else {
            x += 16 * Math.sin(time * 0.35 + i);
            y = (0.3 + 0.7 * b) * height + 11 * Math.sin(time * 0.5 + i * 2);
            shown = kind === "firefly" ? Math.max(0, Math.sin(time * 0.9 + i * 2.4)) : 0.3;
        }

        c.globalAlpha = shown;

        if (kind === "leaf") {
            oval(c, x, y, 3.4, 1.9, color, Math.sin(time * 1.3 + i) * 1.2);
        } else {
            oval(c, x, y, 1 + own, 1 + own, color);
        }
    }

    c.globalAlpha = 1;
}
