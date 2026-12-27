import { smooth } from "../lib/timeline";
import {
    BAND_EDGE,
    type Band,
    BELLY,
    BLUSH,
    BODY,
    type Costume,
    CREAM,
    EAR,
    FUR,
    GLINT,
    GREEN,
    HEADBAND,
    HOLDING,
    KNOT,
    NOSE,
    PI,
    SHADE,
} from "./rhoArt";
import { INK } from "./shapes";

/** How Rho stands. Everything is 0 while he stands still and looks at the player. */
export interface Pose {
    /** Where he looks: -1 is left, 1 is right. */
    yaw: number;
    /** How far he is into his walk, in radians: one foot forward and back in 2π. */
    step: number;
    /** How much of the walk shows, from 0 to 1. */
    go: number;
    /** How far he is off the ground. In px, as `size`. */
    lift: number;
    /** Lower and wider, or taller where it is below 0. */
    squash: number;
    /** In radians. */
    lean: number;
    /** How far his paws are up, from 0 to 1, as the player sees them. */
    left: number;
    right: number;
    /** Laughs from 0.5 on. */
    joy: number;
    /** How far his eyes are shut, from 0 to 1. */
    shut: number;
}

export const STANDING: Pose = {
    yaw: 0,
    step: 0,
    go: 0,
    lift: 0,
    squash: 0,
    lean: 0,
    left: 0,
    right: 0,
    joy: 0,
    shut: 0,
};

/** What he has on, ready to be drawn. */
export interface Dressed {
    band: Band | null;
    things: Partial<Record<"head" | "eyes" | "neck" | "back" | "paw", HTMLImageElement>>;
}

export const UNDRESSED: Dressed = { band: GREEN, things: {} };

/** Room around him for hats and wings, in the units of his drawing. */
const ROOM = 40;
const BOX = 120 + 2 * ROOM;

async function pictureOf(art: string): Promise<HTMLImageElement> {
    const picture = new Image();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BOX * 3}" height="${BOX * 3}" viewBox="${-ROOM} ${-ROOM} ${BOX} ${BOX}">${art}</svg>`;
    picture.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    await picture.decode();

    return picture;
}

export async function dress({ band = GREEN, ...costume }: Costume): Promise<Dressed> {
    const parts = { ...costume, paw: costume.paw && costume.paw + HOLDING };
    const drawn = await Promise.all(
        (["head", "eyes", "neck", "back", "paw"] as const).map(async (part) => {
            const art = parts[part];

            return art ? ([[part, await pictureOf(art)]] as const) : [];
        }),
    );

    return { band, things: Object.fromEntries(drawn.flat()) };
}

const part = (d: string): Path2D => new Path2D(d);

const PARTS = {
    body: part(BODY),
    belly: part(BELLY),
    band: part(HEADBAND),
    bandEdge: part(BAND_EDGE),
    knot: KNOT.map(part),
    nose: part(NOSE),
    pi: part(PI),
    smile: part("M54 77Q60 83 66 76.5"),
    laugh: part("M51 76Q60 93 69 76Z"),
    tongue: part("M56 84Q60 81 64 84Q60 88 56 84Z"),
};

const EYES = [46, 74] as const;

export const clamp = (x: number, least = 0, most = 1): number => Math.min(most, Math.max(least, x));
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export function oval(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string,
    turn = 0,
): void {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn, 0, 7);
    c.fill();
}

function fill(c: CanvasRenderingContext2D, shape: Path2D, color: string): void {
    c.fillStyle = color;
    c.fill(shape);
}

function stroke(c: CanvasRenderingContext2D, shape: Path2D, width: number, color: string): void {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke(shape);
}

/** Moves what lies on his round front to the side, a little narrower the further it goes. */
function around(c: CanvasRenderingContext2D, by: number, narrow: number, draw: () => void): void {
    c.save();
    c.translate(60 + by, 0);
    c.scale(1 - narrow, 1);
    c.translate(-60, 0);
    draw();
    c.restore();
}

function drawFeet(c: CanvasRenderingContext2D, { yaw, step, go }: Pose): void {
    for (const [x, phase] of [
        [43, 0],
        [77, Math.PI],
    ] as const) {
        // One is on the ground while the other one is lifted forward.
        const up = Math.max(0, Math.cos(step + phase)) * go;
        const at =
            mix(x, 60 + (x - 60) * 0.78, Math.abs(yaw)) + 5 * yaw + 9 * yaw * Math.sin(step + phase) * go;

        oval(c, at, 102.6 - 6.5 * up, 11, 5.6, SHADE, -0.25 * yaw * up);
    }
}

/** The ends of the headband trail behind the way he looks, at the player's right while he looks at them. */
function drawKnot(c: CanvasRenderingContext2D, { yaw, step, go }: Pose, band: Band): void {
    for (const [isLeft, out] of [
        [false, 1 - clamp(yaw * 1.6)],
        [true, clamp(yaw * 1.6 - 0.6)],
    ] as const) {
        if (out > 0.02) {
            c.save();

            if (isLeft) {
                c.translate(120, 0);
                c.scale(-1, 1);
            }

            c.translate(-24 * (1 - out), 1.6 * Math.sin(step) * go);
            fill(c, PARTS.knot[0] as Path2D, band.shade);
            fill(c, PARTS.knot[1] as Path2D, band.face);
            c.restore();
        }
    }
}

function drawEars(c: CanvasRenderingContext2D, yaw: number): void {
    for (const x of [27, 93]) {
        const thin = x > 60 === yaw > 0 ? 1 - 0.1 * Math.abs(yaw) : 1;
        const at = x + 3 * yaw;

        oval(c, at, 34.5, 12.5 * thin, 12.5, SHADE);
        oval(c, at, 32, 12 * thin, 12, FUR);
        oval(c, at + 2.4 * yaw, 32.5, 6.4 * thin, 6.4, EAR);
    }
}

/** It grows from behind his body, so only the part outside it shows. */
function drawRaised(c: CanvasRenderingContext2D, side: -1 | 1, up: number): void {
    const x = (at: number): number => (side > 0 ? at : 120 - at);
    const [handX, handY] = [x(mix(98, 109, up)), mix(82, 45, up)];
    const turn = side * mix(2.2, 1.75, up);
    const arm = new Path2D();
    arm.moveTo(x(92), 75);
    arm.quadraticCurveTo(x(mix(100, 108, up)), mix(80, 63, up), handX, handY);

    stroke(c, arm, 11, SHADE);
    stroke(c, arm, 8.4, FUR);
    oval(c, handX, handY + 1.4, 8.4, 5.4, SHADE, turn);
    oval(c, handX, handY, 8, 5, FUR, turn);
}

function drawBand(c: CanvasRenderingContext2D, yaw: number, band: Band): void {
    fill(c, PARTS.bandEdge, band.shade);

    if (band.stripes) {
        const wide = 86 / band.stripes.length;
        c.save();
        c.clip(PARTS.band);

        for (const [i, color] of band.stripes.entries()) {
            c.fillStyle = color;
            c.fillRect(17 + i * wide, 30, wide + 1, 40);
        }

        c.restore();
    } else {
        fill(c, PARTS.band, band.face);
    }

    around(c, 15 * yaw, 0.12 * Math.abs(yaw), () => stroke(c, PARTS.pi, 1.7, band.pi));

    for (const [x, size] of [
        [99.6, 1 - clamp(yaw * 1.6)],
        [20.4, clamp(yaw * 1.6 - 0.6)],
    ] as const) {
        if (size > 0.05) {
            oval(c, x, 51.6, 3.6 * size, 4.6 * size, band.shade);
        }
    }
}

function drawFace(c: CanvasRenderingContext2D, { yaw, joy, shut }: Pose): void {
    const at = (x: number, by: number): number => 60 + (x - 60) * (1 - 0.13 * Math.abs(yaw)) + by * yaw;
    const thin = (x: number): number => (x > 60 === yaw > 0 ? 1 - 0.2 * Math.abs(yaw) : 1);

    for (const x of EYES) {
        const middle = at(x, 15);

        if (joy > 0.5) {
            const eye = new Path2D();
            eye.moveTo(middle - 6, 64);
            eye.quadraticCurveTo(middle, 56, middle + 6, 64);
            stroke(c, eye, 3.3, INK);
        } else {
            oval(c, middle, 62, 5.6 * thin(x), Math.max(0.7, 6 * (1 - shut)), INK);

            if (shut < 0.4) {
                oval(c, middle + 1.5, 60, 1.6, 1.6, GLINT);
            }
        }
    }

    around(c, 17 * yaw, 0, () => {
        if (joy > 0.5) {
            fill(c, PARTS.laugh, INK);
            fill(c, PARTS.tongue, EAR);
        } else {
            stroke(c, PARTS.smile, 2.7, INK);
        }
    });
}

/** A paw in front of him swings with his walk, and goes out of sight before it comes up behind him. */
function drawPaw(c: CanvasRenderingContext2D, side: -1 | 1, up: number, { yaw, step, go }: Pose): void {
    const swing = Math.sin(step) * go;
    const middle = 60 - side * 24 * (1 - 0.1 * Math.abs(yaw)) + 6 * yaw;
    const x = middle + side * swing * (yaw || 0.4) * 5.5 - side * up * 60;
    const y = 85 - 1.5 * Math.abs(swing);
    const turn = side * (0.77 - 0.5 * side * yaw);

    oval(c, x, y + 2.2, 8.4, 5, SHADE, turn);
    oval(c, x, y, 8, 4.7, FUR, turn);
}

/** From here on a paw is up behind him. */
const RAISED = 0.12;

/**
 * Rho, joint by joint, so that he can walk and turn, which a drawing in one piece can't. He stands on `foot`; `size` is
 * how wide the box of his drawing is.
 */
export function drawRho(
    c: CanvasRenderingContext2D,
    x: number,
    foot: number,
    size: number,
    pose: Pose,
    { band, things }: Dressed,
): void {
    const { yaw, step, go, lift, squash, lean, left, right } = pose;
    const [scale, far, high] = [size / 120, Math.abs(yaw), clamp(lift / 14)];
    const holds = things.paw !== undefined;

    const put = (thing: HTMLImageElement | undefined, by: number, narrow = 0): void => {
        if (thing) {
            around(c, by, narrow, () => c.drawImage(thing, -ROOM, -ROOM, BOX, BOX));
        }
    };

    oval(c, x, foot, size * (0.29 - 0.07 * high), size * 0.062, `rgb(8 14 18 / ${0.34 - 0.14 * high})`);
    c.save();
    c.translate(x, foot - lift);
    c.rotate(lean);
    c.scale(scale * (1 + squash * 0.8), scale * (1 - squash));
    c.translate(-60, -106);

    put(things.back, -6 * yaw);
    drawFeet(c, pose);
    c.translate(0, (-1.6 - 1.8 * Math.abs(Math.cos(step))) * go);
    if (band) {
        drawKnot(c, pose, band);
    }

    drawEars(c, yaw);

    if (left > RAISED && !holds) {
        drawRaised(c, -1, left);
    }

    if (right > RAISED) {
        drawRaised(c, 1, right);
    }

    c.save();
    c.translate(0, 3);
    fill(c, PARTS.body, SHADE);
    c.restore();
    fill(c, PARTS.body, FUR);

    // His face and belly slide over the round body, never past its edge.
    c.save();
    c.clip(PARTS.body);
    around(c, 9 * yaw, 0.08 * far, () => fill(c, PARTS.belly, CREAM));
    c.globalAlpha = 0.55;

    for (const cheek of [38.5, 81.5]) {
        oval(c, 60 + (cheek - 60) * (1 - 0.13 * far) + 14 * yaw, 74.5, 4.4, 2.5, BLUSH);
    }

    c.restore();
    around(c, 18.5 * yaw, 0, () => fill(c, PARTS.nose, INK));

    if (band) {
        drawBand(c, yaw, band);
    }

    drawFace(c, pose);

    c.save();

    if (far > 0.05) {
        c.clip(PARTS.body);
    }

    put(things.eyes, 15 * yaw, 0.13 * far);
    c.restore();
    put(things.neck, 7 * yaw, 0.08 * far);
    put(things.head, 3 * yaw);

    if (holds) {
        put(things.paw, 3 * yaw);
    } else if (left <= RAISED) {
        drawPaw(c, 1, left, pose);
    }

    if (right <= RAISED) {
        drawPaw(c, -1, right, pose);
    }

    c.restore();
}

/** Where his raised right paw is, from the point he stands on. */
export function pawOf(size: number, { lift, lean }: Pose): { x: number; y: number } {
    const [side, up] = [(47 * size) / 120, (-61 * size) / 120];

    return {
        x: side * Math.cos(lean) - up * Math.sin(lean),
        y: up * Math.cos(lean) + side * Math.sin(lean) - lift,
    };
}

/** 0 at both ends and 1 in the middle. */
export const hump = (k: number): number => Math.sin(Math.PI * clamp(k));

export const soft = (k: number): number => smooth(clamp(k));
