import { isCalm } from "../../lib/motion";
import { between } from "../../lib/random";

/** Between two circles of digits, in px. */
const APART = 34;
/** One whole turn of a circle, in ms. */
const TURN = 180_000;
const DIM = 0.14;
const STARS = 7;

type Context = CanvasRenderingContext2D;

/** What a speck looks like at one moment. */
interface Look {
    x: number;
    y: number;
    size: number;
    turn: number;
    alpha: number;
}

export type Shape = "dot" | "star" | "leaf" | "petal" | "gem";

interface Speck {
    color: string;
    shape: Shape;
    /** In seconds. */
    born: number;
    life: number;
    /** From its age, 0 to 1. */
    at: (k: number) => Look;
    /** Comes back in another place when it is gone. */
    again?: () => Speck;
}

/** Specks that keep moving around something. */
export interface Drift {
    move: "rise" | "fall" | "orbit" | "twinkle";
    shape: Shape;
    count: number;
    /** How long each lives, in seconds. */
    life: number;
}

export interface Aura {
    /** Light is drawn in for `ms`. */
    gather(ms: number, color: string): void;
    /** And bursts out: the circles light up one after another. A brief one is over before the next can follow. */
    burst(color: string, isBrief?: boolean): void;
    drift(drift: Drift, colors: readonly string[]): void;
    stop(): void;
}

/** Each about 10 px large, around the middle. */
const SHAPES: Record<Shape, (g: Context) => void> = {
    dot(g) {
        g.arc(0, 0, 4, 0, 2 * Math.PI);
    },

    star(g) {
        for (let i = 0; i < 8; i++) {
            const r = i % 2 === 0 ? 8 : 2.2;
            g.lineTo(r * Math.sin((i * Math.PI) / 4), -r * Math.cos((i * Math.PI) / 4));
        }
    },

    leaf(g) {
        g.moveTo(0, 8);
        g.bezierCurveTo(-13, 0, -7, -10, 0, -4);
        g.bezierCurveTo(7, -10, 13, 0, 0, 8);
    },

    petal(g) {
        g.ellipse(0, 0, 3.6, 7, 0, 0, 2 * Math.PI);
    },

    gem(g) {
        g.moveTo(0, -8);
        g.lineTo(6, 0);
        g.lineTo(0, 8);
        g.lineTo(-6, 0);
    },
};

/** Ways for one speck to go. `r` is how far the thing in the middle reaches. */
const MOVES: Record<Drift["move"], (r: number) => Speck["at"]> = {
    rise(r) {
        const [x, y] = [between(-1.5, 1.5) * r, between(0.2, 1.4) * r];
        const [sway, size] = [between(-14, 14), between(0.5, 1.2)];

        return (k) => ({
            x: x + sway * Math.sin(5 * k),
            y: y - 1.7 * r * k,
            size,
            turn: 0.06 * sway * k,
            alpha: Math.sin(Math.PI * k),
        });
    },

    fall(r) {
        const [x, sway, size] = [between(-1.7, 1.7) * r, between(10, 26), between(0.7, 1.4)];
        const [from, spin] = [between(0, 6), between(-3, 3)];

        return (k) => ({
            x: x + sway * Math.sin(5 * k + from),
            y: (4 * k - 1.9) * r,
            size,
            turn: from + spin * k,
            alpha: Math.min(1, 6 * k, 4 * (1 - k)),
        });
    },

    orbit(r) {
        const [from, tilt] = [between(0, 2 * Math.PI), between(-0.35, 0.35)];
        const [wide, size] = [between(1.2, 1.5) * r, between(0.6, 1.1)];

        return (k) => {
            const angle = from + 2 * Math.PI * k;
            const [x, y] = [wide * Math.cos(angle), 0.36 * wide * Math.sin(angle)];

            return {
                x: x * Math.cos(tilt) - y * Math.sin(tilt),
                y: x * Math.sin(tilt) + y * Math.cos(tilt),
                size: size * (0.8 + 0.3 * Math.sin(angle)),
                turn: angle,
                alpha: Math.min(1, 8 * k, 8 * (1 - k)) * (0.65 + 0.35 * Math.sin(angle)),
            };
        };
    },

    twinkle(r) {
        const [angle, far, size] = [between(0, 2 * Math.PI), between(0.95, 1.65) * r, between(0.7, 1.7)];

        return (k) => ({
            x: far * Math.cos(angle),
            y: far * Math.sin(angle),
            size: size * Math.sin(Math.PI * k),
            turn: 0.8 * k,
            alpha: 1,
        });
    },
};

/** Digits of pi on one circle, drawn once and then only turned. */
function circle(digits: string, radius: number, sharp: number, ink: string): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    const half = radius + 14;
    const g = canvas.getContext("2d");
    const digitsOn = Math.floor((2 * Math.PI * radius) / 19);

    canvas.width = canvas.height = 2 * half * sharp;
    canvas.style.cssText = `position:absolute;left:${-half}px;top:${-half}px;width:${2 * half}px;height:${2 * half}px;opacity:${DIM};will-change:transform,opacity`;

    if (g) {
        g.scale(sharp, sharp);
        g.translate(half, half);
        g.font = "700 16px 'JetBrains Mono', monospace";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = ink;

        for (let i = 0; i < digitsOn; i++) {
            g.save();
            g.rotate((i / digitsOn) * 2 * Math.PI);
            g.fillText(digits[i % digits.length] ?? "", 0, -radius);
            g.restore();
        }
    }

    return canvas;
}

/** Slow circles of digits and light around something that is about to change. `reach` is how far that goes from the middle of `holder`. */
export function aura(holder: HTMLElement, digits: string, reach: number, circles: number): Aura {
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d");

    if (isCalm() || !g) {
        return { gather() {}, burst() {}, drift() {}, stop() {} };
    }

    const sharp = Math.min(1.5, devicePixelRatio || 1);
    const ink = getComputedStyle(holder).color;
    const half = Math.min(320, reach * 3.4);
    const rings = Array.from({ length: circles }, (_, i) =>
        circle(digits, reach * 1.22 + i * APART, sharp, ink),
    );
    let specks: Speck[] = [];
    let frame = 0;

    canvas.width = canvas.height = 2 * half * sharp;
    canvas.style.cssText = `position:absolute;left:${-half}px;top:${-half}px;width:${2 * half}px;height:${2 * half}px`;
    holder.replaceChildren(...rings, canvas);

    for (const [i, ring] of rings.entries()) {
        const from = (i * 180) / Math.PI;
        const way = i % 2 === 0 ? 360 : -360;
        ring.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${from + way}deg)` }], {
            duration: TURN,
            iterations: Infinity,
        });
    }

    const now = (): number => performance.now() / 1000;

    const draw = (): void => {
        const s = now();
        specks = specks.flatMap((speck) =>
            s < speck.born + speck.life ? [speck] : speck.again ? [speck.again()] : [],
        );
        g.setTransform(sharp, 0, 0, sharp, half * sharp, half * sharp);
        g.clearRect(-half, -half, 2 * half, 2 * half);

        for (const { born, life, at, color, shape } of specks) {
            const k = (s - born) / life;

            if (k <= 0) {
                continue;
            }

            const { x, y, size, turn, alpha } = at(k);
            g.save();
            g.globalAlpha = Math.max(0, Math.min(1, alpha));
            g.fillStyle = color;
            g.translate(x, y);
            g.rotate(turn);
            g.scale(size, size);
            g.beginPath();
            SHAPES[shape](g);
            g.fill();
            g.restore();
        }

        // Nothing is drawn while there is nothing to see.
        frame = specks.length > 0 ? requestAnimationFrame(draw) : 0;
    };

    const add = (more: Speck[]): void => {
        specks.push(...more);
        frame ||= requestAnimationFrame(draw);
    };

    const pick = (color: string, i: number): string => [color, "#fff", "#ffc21a"][i % 3] ?? color;

    return {
        gather(ms, color) {
            const long = ms / 1000;

            add(
                Array.from({ length: 20 }, (_, i): Speck => {
                    const angle = between(0, 2 * Math.PI);
                    const far = reach * between(1.3, 2.1);
                    const size = between(0.6, 1.2);

                    return {
                        color: pick(color, i),
                        shape: i % 2 === 0 ? "star" : "dot",
                        born: now() + between(0, long / 2),
                        life: long / 2,
                        at(k) {
                            const d = far * (1 - k * k);
                            const a = angle + 0.9 * k;

                            return {
                                x: d * Math.cos(a),
                                y: d * Math.sin(a),
                                size: size * (1 - 0.4 * k),
                                turn: a,
                                alpha: 5 * k,
                            };
                        },
                    };
                }),
            );
        },

        burst(color, isBrief = false) {
            for (const [i, ring] of rings.entries()) {
                const long = (i + 3.2) / 5.5;
                ring.animate(
                    Array.from({ length: 13 }, (_, n) => ({
                        opacity: DIM + 0.6 * Math.exp(-(((n / 12) * long * 5.5 - i - 0.6) ** 2) * 1.1),
                    })),
                    { duration: long * 1000 },
                );
            }

            const shards = Array.from({ length: isBrief ? 12 : 24 }, (_, i): Speck => {
                const angle = between(0, 2 * Math.PI);
                const far = reach * between(1.1, 2.4);
                const size = between(0.6, 1.3);
                const spin = between(-5, 5);

                return {
                    color: pick(color, i),
                    shape: i % 3 !== 0 ? "star" : "dot",
                    born: now(),
                    life: isBrief ? between(0.4, 0.7) : between(0.7, 1.2),
                    at(k) {
                        const d = reach * 0.5 + (far - reach * 0.5) * (1 - (1 - k) ** 3);

                        return {
                            x: d * Math.cos(angle),
                            y: d * Math.sin(angle) + 30 * k * k,
                            size: size * (1 - k / 2),
                            turn: spin * k,
                            alpha: 1.6 * (1 - k),
                        };
                    },
                };
            });

            const stars = Array.from({ length: isBrief ? 0 : STARS }, (_, i): Speck => {
                const angle = between(0, 2 * Math.PI);
                const far = between(1, 1.65) * reach;
                const size = between(0.7, 1.7);

                return {
                    color: pick(color, i),
                    shape: "star",
                    born: now() + 0.3 + i * 0.12,
                    life: 1.2,
                    at: (k) => ({
                        x: far * Math.cos(angle),
                        y: far * Math.sin(angle),
                        size: size * Math.sin(Math.PI * k),
                        turn: 0.8 * k,
                        alpha: 1,
                    }),
                };
            });

            add([...shards, ...stars]);
        },

        drift({ move, shape, count, life }, colors) {
            const speck = (i: number, born: number): Speck => {
                const long = life * between(0.8, 1.2);

                return {
                    color: colors[i % colors.length] ?? "#fff",
                    shape,
                    born,
                    life: long,
                    at: MOVES[move](reach),
                    again: () => speck(i, now()),
                };
            };

            add(Array.from({ length: count }, (_, i) => speck(i, now() + (i / count) * life)));
        },

        stop: () => cancelAnimationFrame(frame),
    };
}
