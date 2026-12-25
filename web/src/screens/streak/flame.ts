import type { Heat } from "../../lib/heat";
import { isCalm } from "../../lib/motion";
import { between } from "../../lib/random";

const { sin, cos, exp, PI, min, max } = Math;

/** What the canvas shows, around a flame that is 200 wide and stands at `FOOT`. */
export const VIEW = { left: 200, top: 80, width: 600, height: 430 } as const;
const FOOT = 236;
const HEART = { x: 100, y: 168 };
const HEIGHT = 226;

/** The flame, from the outside in. */
export const LAYERS = [
    "M100 236C50 236 18 203 18 156C18 127 29 106 41 87C45 80 53 81 55 89C58 102 64 110 74 113C72 82 86 42 113 14C118 9 125 11 125 18C126 47 137 66 148 86C151 91 155 91 158 85C161 78 163 72 167 65C171 60 176 62 177 68C181 98 182 128 182 156C182 203 150 236 100 236Z",
    "M100 232C59 232 33 204 33 165C33 143 41 127 50 114C54 124 63 131 78 130C78 101 91 74 111 50C115 75 130 90 143 107C148 114 154 114 159 109C164 125 167 145 167 165C167 204 141 232 100 232Z",
    "M100 227C68 227 47 205 47 174C47 153 59 140 73 129C86 119 94 107 99 93C101 88 105 88 107 93C112 109 124 118 135 129C147 141 153 156 153 174C153 205 132 227 100 227Z",
] as const;
const CORE = 2;
const POINTS = 120;
/** By then nothing is left of how it caught, in seconds. */
const SETTLED = 3;

/** How a flame goes out, from the first gust: how tall and wide it still is at each second. */
const GOING = [
    [0, 1, 1],
    [0.2, 0.76, 1.06],
    [0.44, 0.95, 0.96],
    [0.7, 0.52, 0.8],
    [0.92, 0.62, 0.66],
    [1.3, 0.2, 0.26],
    [1.48, 0.27, 0.24],
    [1.74, 0, 0.08],
] as const;
/** When nothing burns any more and it begins to smoke. */
const OUT = 1.7;
/** All of it, with the last of the smoke, in seconds. */
export const GONE = 3.6;

/** From 0 to 1 while `s` goes from `a` to `b`, soft at both ends. */
export function ease(s: number, a: number, b: number): number {
    const k = max(0, min(1, (s - a) / (b - a)));

    return k * k * (3 - 2 * k);
}

/** The same, but it runs a little past 1 and settles back. */
export function overshoot(s: number, a: number, b: number): number {
    const k = max(0, min(1, (s - a) / (b - a))) - 1;

    return 1 + 2.7 * k ** 3 + 1.7 * k ** 2;
}

/** Where it is at `s`, soft at every step on the way. */
function goingAt(s: number): [tall: number, width: number] {
    const next = GOING.findIndex(([at]) => at > s);
    const [from, to] = [GOING[next - 1], GOING[next]];

    if (!from || !to) {
        return [0, 0];
    }

    const k = ease(s, from[0], to[0]);

    return [from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k];
}

const spring = (s: number): number => (s <= 0 ? 0 : 1 - exp(-5.2 * s) * cos(9.5 * s));

interface OutlinePoint {
    x: number;
    y: number;
    /** From 0 at the foot to 1 at the top. */
    high: number;
    side: number;
}

function outlineOf(path: string): OutlinePoint[] {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
    el.setAttribute("d", path);
    const length = el.getTotalLength();

    return Array.from({ length: POINTS }, (_, i) => {
        const { x, y } = el.getPointAtLength((length * i) / POINTS);

        return { x, y, high: max(0, (FOOT - y) / HEIGHT), side: (x - 100) / 82 };
    });
}

/** A digit drawn once, so a frame only moves and fades pictures. */
function stamp(digit: string, size: number, ink: string, edge?: string): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d");
    canvas.width = canvas.height = size * 2;

    if (g) {
        g.scale(2, 2);
        g.font = `1000 ${size * 0.8}px Nunito, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";

        if (edge) {
            g.strokeStyle = edge;
            g.lineWidth = 1.6;
            g.lineJoin = "round";
            g.strokeText(digit, size / 2, size / 2);
        }

        g.fillStyle = ink;
        g.fillText(digit, size / 2, size / 2);
    }

    return canvas;
}

/** A round cloud that is thickest in its middle. */
function cloud(ink: string): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d");
    canvas.width = canvas.height = 64;

    if (g) {
        const shade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        shade.addColorStop(0, "#000");
        shade.addColorStop(1, "#0000");
        g.fillStyle = shade;
        g.fillRect(0, 0, 64, 64);
        g.globalCompositeOperation = "source-in";
        g.fillStyle = ink;
        g.fillRect(0, 0, 64, 64);
    }

    return canvas;
}

export interface Flame {
    /** Draws it `s` seconds in. */
    draw(s: number): void;
    /** Draws it as it burns long after that, `s` seconds on. */
    burn(s: number): void;
    /** Draws it as it goes out, `age` seconds from the first gust and `s` seconds into `burn`. Returns how much light it still gives. */
    die(s: number, age: number): number;
    /** Draws it gray, before anything has come to it. */
    cold(): void;
    /** When it catches, in seconds. */
    lit: number;
    /** From 0 for one day to 1 for a thousand: how big a flare it is. */
    power: number;
}

/**
 * Digits float in loosely, gather on a slowly turning ring around the gray flame and are drawn into it one by one, until
 * it catches. A longer streak brings more digits and a bigger flare.
 */
export function flame(
    canvas: HTMLCanvasElement,
    heat: Heat,
    streak: number,
    digitsOf: (n: number) => string = () => "",
): Flame {
    const power = min(1, Math.log10(max(1, streak)) / 3);
    const g = canvas.getContext("2d");

    if (!g) {
        return { draw() {}, burn() {}, die: () => 0, cold() {}, lit: 0, power };
    }

    const sharp = min(2, devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * sharp);
    canvas.height = Math.round(canvas.clientHeight * sharp);

    const zoom = canvas.width / VIEW.width;
    const style = getComputedStyle(canvas);
    const color = (name: string): string => style.getPropertyValue(name).trim();
    const isLight = style.colorScheme === "light";
    const ash = color("--lock");
    const ember = color("--lock-ink");
    const hot = isLight ? heat.edge : heat.sparks[1];
    const paint = heat.paint.map((colors) => {
        const shade = g.createLinearGradient(0, 20, 0, FOOT);

        for (const [i, color] of colors.entries()) {
            shade.addColorStop(i / (colors.length - 1), color);
        }

        return shade;
    });
    const layers = LAYERS.map((path) => ({ path: new Path2D(path), points: outlineOf(path) }));

    /** A wave climbs from the fixed foot to the swinging tips. */
    const layer = (
        index: number,
        fill: string | CanvasGradient,
        {
            s = 0,
            sway = 0,
            width = 1,
            tall = 1,
        }: { s?: number; sway?: number; width?: number; tall?: number },
    ): void => {
        const shape = layers[index];

        if (!shape) {
            return;
        }

        g.save();
        g.translate(100, FOOT);
        g.scale(width, tall);
        g.translate(-100, -FOOT);
        g.fillStyle = fill;

        if (sway === 0) {
            g.fill(shape.path);
        } else {
            g.beginPath();

            for (const { x, y, high, side } of shape.points) {
                g.lineTo(
                    x +
                        sway *
                            high ** 1.5 *
                            (11 * sin(s * 4.4 - high * 3.4) + 4.5 * sin(s * 7.3 - high * 5.6 + 1)),
                    y +
                        sway *
                            high ** 1.3 *
                            (6 * sin(s * 5.2 - high * 2 + side * 1.9) + 3 * sin(s * 8.7 + side * 3.1)),
                );
            }

            g.closePath();
            g.fill();
        }

        g.restore();
    };

    const dot = (x: number, y: number, r: number, fill: string, alpha: number): void => {
        g.globalAlpha = alpha;
        g.fillStyle = fill;
        g.beginPath();
        g.arc(x, y, r, 0, 2 * PI);
        g.fill();
    };

    const total = max(3, min(streak, Math.round(6 + 18 * power)));
    const isCrowded = total > 12;
    const size = isCrowded ? 34 : 40;
    const step = 0.55 / (total - 1);
    const turns = Array.from({ length: total }, (_, i) => ({ i, by: Math.random() }))
        .sort((a, b) => a.by - b.by)
        .map(({ i }) => i);

    // Each digit has its own size, tilt, wobble and pull, so the ring never looks stamped out.
    const digits = [...digitsOf(total)].map((digit, i) => ({
        i,
        gray: stamp(digit, size, isLight ? color("--dim") : ember),
        lit: stamp(digit, size, hot, isLight ? heat.edge : undefined),
        scale: between(0.82, 1.18),
        tilt: between(-0.2, 0.2),
        wobble: between(4, 11),
        pace: between(0.8, 1.3),
        reach: between(-14, 14) - (isCrowded && i % 2 === 1 ? 24 : 0),
        pull: between(0.34, 0.5),
        angle: -PI * 1.12 + (i / (total - 1)) * PI * 1.24,
        born: between(0, 0.75),
        /** When it is in the flame. */
        at: 1.85 + turns.indexOf(i) * step + between(-0.3, 0.3) * step,
    }));
    const lit = max(0, ...digits.map(({ at }) => at)) + 0.03;

    const bits = Array.from({ length: Math.round(12 + 26 * power) }, (_, i) => ({
        angle: between(-2.9, -0.24),
        far: between(70, 140) * (1 + 0.5 * power),
        r: between(2, 4.2 + 1.5 * power),
        life: between(0.6, 1 + 0.4 * power),
        color: heat.sparks[i % 3] ?? hot,
    }));
    const embers = Array.from({ length: Math.round(5 + 8 * power) }, (_, i) => ({
        x: (i % 2 === 1 ? 1 : -1) * between(30, 84),
        r: between(1.6, 3.2),
        life: between(2.2, 3.4),
        color: heat.sparks[i % 3 === 0 ? 0 : 1],
    }));

    const puffs = Array.from({ length: 7 }, (_, i) => ({
        late: i * 0.11,
        drift: (i % 2 === 1 ? 1 : -1) * between(4, 24),
        r: between(20, 32),
        life: between(0.9, 1.2),
    }));
    const smoke = cloud(ember);

    const gather = (s: number): void => {
        for (const one of digits) {
            const shown = ease(s, one.born, one.born + 0.6);

            if (s >= one.at || shown === 0) {
                continue;
            }

            const pulled = max(0, min(1, (s - one.at + one.pull) / one.pull));
            const near = ease(pulled * pulled, 0, 1);
            const left = 1 - near;
            const coming = 1 - (1 - min(1, max(0, (s - one.born) / 1.2))) ** 2;
            const r =
                205 +
                one.reach +
                70 * (1 - coming) -
                55 * ease(s, 0, 1.4) +
                one.wobble * sin(s * 2.3 * one.pace + one.i * 1.7);
            const a = one.angle + 0.1 * s;
            const x = HEART.x + cos(a) * r;
            const y = HEART.y - 30 + sin(a) * r * 0.78 + 0.6 * one.wobble * cos(s * 1.9 * one.pace + one.i);
            const wide =
                size *
                one.scale *
                (0.85 + 0.15 * shown) *
                (0.94 + 0.06 * sin(s * 3 * one.pace + one.i)) *
                (0.35 + 0.65 * ease(left, 0, 0.3));
            const warm = 1 - ease(left, 0.35, 0.9);
            const there = shown * ease(left, 0, 0.1);

            g.save();
            g.translate(x + (HEART.x - x) * near, y + (HEART.y - y) * near);
            g.rotate(one.tilt * left + 0.08 * sin(s * 2 * one.pace + one.i));
            g.globalAlpha = there * (1 - warm);
            g.drawImage(one.gray, -wide / 2, -wide / 2, wide, wide);
            g.globalAlpha = there * warm;
            g.drawImage(one.lit, -wide / 2, -wide / 2, wide, wide);
            g.restore();
        }
    };

    /** The gray flame: every digit that goes in warms its heart a little and makes it swell for a moment. */
    const drawCold = (s: number, age: number): void => {
        const dip = ease(age, -0.34, 0) * (1 - ease(age, 0, 0.1));
        const fed = digits.filter(({ at }) => s >= at);
        const swell = min(
            1.4,
            (10 / max(10, total)) * fed.reduce((sum, { at }) => sum + exp(-9 * (s - at)), 0),
        );
        const puff = 1 + 0.04 * swell;
        const width = (1 + dip * 0.16 + ease(age, 0, 0.04) * (1 - spring(age)) * 0.1) * puff;
        const shape = { width, tall: (1 - dip * 0.28) * puff };
        const there = 1 - ease(age, 0.06, 0.24);

        g.globalAlpha = there;
        layer(0, ash, shape);
        g.globalAlpha = there * 0.35;
        layer(CORE, ember, shape);
        g.globalAlpha = (there * (isLight ? 0.5 : 0.85) * fed.length) / total;
        layer(CORE, paint[CORE] ?? hot, shape);
    };

    const drawRing = (age: number): void => {
        const k = ease(age, 0, 0.5 + 0.2 * power);
        const far = (1 + 0.6 * power) * k;

        if (k > 0 && k < 1) {
            g.globalAlpha = 0.8 * (1 - k);
            g.strokeStyle = hot;
            g.lineWidth = (6 + 3 * power) * (1 - k) + 1;
            g.beginPath();
            g.ellipse(100, FOOT - 10, 40 + 110 * far, 8 + 14 * far, 0, 0, 2 * PI);
            g.stroke();
        }
    };

    const drawLit = (s: number, age: number): void => {
        const live = ease(age, 0, 0.5);

        if (!isCalm()) {
            for (const [i, { x, r, life, color }] of embers.entries()) {
                const k = (s / life + i / embers.length) % 1;
                dot(
                    100 + x * (1 - 0.3 * k) + 9 * sin(k * 6 + i),
                    120 - 150 * k,
                    r * (1 - 0.5 * k),
                    color,
                    live * sin(PI * k),
                );
            }

            drawRing(age);

            if (power > 0.5) {
                drawRing(age - 0.14);
            }
        }

        g.globalAlpha = 1;

        for (const [i, strength] of [1, 0.9, 0.75].entries()) {
            const t = age - i * 0.05;
            const up = spring(t);
            const tall = 1 + 1.7 * (1 + 0.6 * power) * (up - 1);

            if (t > 0) {
                layer(i, paint[i] ?? hot, {
                    s: s - i * 0.1,
                    sway: isCalm() ? 0 : live * strength,
                    width: min(1.06, 0.3 + 0.7 * up) * (2 - min(1.3, max(0.8, tall))),
                    tall: up < 1 && t < 0.3 ? up : tall,
                });
            }
        }

        if (!isCalm()) {
            for (const { angle, far, r, life, color } of bits) {
                const k = age / life;
                const gone = far * (1 - (1 - k) ** 3);

                if (k < 1) {
                    dot(
                        100 + cos(angle) * (46 + gone),
                        150 + sin(angle) * (50 + gone) + 26 * k * k,
                        r * (1 - 0.6 * k),
                        color,
                        1 - k * k,
                    );
                }
            }
        }
    };

    /** Soft puffs that rise off the tip, drift apart and thin out. */
    const drawSmoke = (age: number): void => {
        for (const { late, drift, r, life } of puffs) {
            const k = (age - OUT - late) / life;

            if (k > 0 && k < 1) {
                const high = 1 - (1 - k) ** 1.8;
                const wide = 2 * r * (0.35 + 0.65 * high);
                g.globalAlpha = 0.6 * ease(k, 0, 0.18) * (1 - k);
                g.drawImage(
                    smoke,
                    118 + drift * high + 5 * sin(5 * k + drift) - wide / 2,
                    8 - 56 * high - wide / 2,
                    wide,
                    wide,
                );
            }
        }
    };

    /** It shrinks into its foot, and the gray flame that was behind it all along is left. */
    const drawDying = (s: number, age: number): number => {
        const [tall, width] = goingAt(age);

        g.globalAlpha = ease(age, 0.15, 0.7);
        layer(0, ash, {});
        g.globalAlpha *= 0.35;
        layer(CORE, ember, {});
        g.globalAlpha = 1;

        for (const [i, strength] of [1, 0.9, 0.75].entries()) {
            if (tall > 0.02) {
                layer(i, paint[i] ?? hot, {
                    s: s - i * 0.1,
                    sway: strength * (1 + 0.8 * ease(age, 0, 0.2) - 0.8 * ease(age, 0.8, 1.3)),
                    width,
                    tall,
                });
            }
        }

        // The last sparks.
        for (const [i, { x, r, life, color }] of embers.entries()) {
            const k = (age - 0.8 - i * 0.07) / (0.4 * life);

            if (k > 0 && k < 1) {
                dot(100 + 0.7 * x * k + 9 * sin(k * 6 + i), 190 - 130 * k, r * (1 - k), color, 1 - k * k);
            }
        }

        drawSmoke(age);

        return min(1, tall * (0.7 + 0.3 * width));
    };

    const wipe = (): void => {
        g.setTransform(zoom, 0, 0, zoom, VIEW.left * zoom, VIEW.top * zoom);
        g.clearRect(-VIEW.left, -VIEW.top, VIEW.width, VIEW.height);
        g.globalAlpha = 1;
    };

    return {
        lit,
        power,

        burn(s) {
            wipe();
            drawLit(s, SETTLED + s);
        },

        die(s, age) {
            wipe();

            const light = drawDying(SETTLED + s, age);
            g.globalAlpha = 1;

            return light;
        },

        cold() {
            wipe();
            drawCold(0, -1);
        },

        draw(s) {
            const age = s - lit;
            wipe();

            if (age < 0.24) {
                drawCold(s, age);
            }

            if (age > 0) {
                drawLit(s, age);
            } else if (!isCalm()) {
                gather(s);
            }

            g.globalAlpha = 1;
        },
    };
}
