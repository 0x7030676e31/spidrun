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

interface Speck {
    color: string;
    isStar: boolean;
    /** In seconds. */
    born: number;
    life: number;
    /** From its age, 0 to 1. */
    at: (k: number) => Look;
}

export interface Aura {
    /** Light is drawn in for `ms`. */
    gather(ms: number, color: string): void;
    /** And bursts out: the circles light up one after another. */
    burst(color: string): void;
    stop(): void;
}

function shape(g: Context, isStar: boolean): void {
    g.beginPath();

    if (!isStar) {
        g.arc(0, 0, 4, 0, 2 * Math.PI);
    } else {
        for (let i = 0; i < 8; i++) {
            const r = i % 2 === 0 ? 8 : 2.2;
            g.lineTo(r * Math.sin((i * Math.PI) / 4), -r * Math.cos((i * Math.PI) / 4));
        }
    }

    g.fill();
}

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
        return { gather() {}, burst() {}, stop() {} };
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
        specks = specks.filter(({ born, life }) => s < born + life);
        g.setTransform(sharp, 0, 0, sharp, half * sharp, half * sharp);
        g.clearRect(-half, -half, 2 * half, 2 * half);

        for (const { born, life, at, color, isStar } of specks) {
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
            shape(g, isStar);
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
                        isStar: i % 2 === 0,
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

        burst(color) {
            for (const [i, ring] of rings.entries()) {
                const long = (i + 3.2) / 5.5;
                ring.animate(
                    Array.from({ length: 13 }, (_, n) => ({
                        opacity: DIM + 0.6 * Math.exp(-(((n / 12) * long * 5.5 - i - 0.6) ** 2) * 1.1),
                    })),
                    { duration: long * 1000 },
                );
            }

            const shards = Array.from({ length: 24 }, (_, i): Speck => {
                const angle = between(0, 2 * Math.PI);
                const far = reach * between(1.1, 2.4);
                const size = between(0.6, 1.3);
                const spin = between(-5, 5);

                return {
                    color: pick(color, i),
                    isStar: i % 3 !== 0,
                    born: now(),
                    life: between(0.7, 1.2),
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

            const stars = Array.from({ length: STARS }, (_, i): Speck => {
                const angle = between(0, 2 * Math.PI);
                const far = between(1, 1.65) * reach;
                const size = between(0.7, 1.7);

                return {
                    color: pick(color, i),
                    isStar: true,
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

        stop: () => cancelAnimationFrame(frame),
    };
}
