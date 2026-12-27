import { type Point, pointsOn } from "../../lib/outline";
import { between } from "../../lib/random";

const { abs, cos, exp, hypot, max, min, PI, sin } = Math;

const EDGE = "#2a94d3";
const FACE = "#7ed1fb";
const LIGHT = "#d2f1ff";
const SPLINTERS = [FACE, "#a5e0fd", "#66c9fb", LIGHT] as const;
/** The flame while it is frozen, from the outside in. */
export const FROZEN = ["#3ba5e2", "#69c5f6", "#c6ecff"] as const;

/** A thick shell that follows the flame. In units of the flame, which stands at 236. */
const SHELL =
    "M100 234C42.3 234 3.3 198.7 3.3 148.4C3.3 115 16.3 87.1 33 64.7C42.3 51.7 60.9 51.7 70.2 64.7C75.8 38.7 88.8 14.5 103.7 -4.1C114.9 -17.1 139.1 -13.4 142.8 5.2C145.6 23.8 152.1 36.8 159.5 48C172.5 42.4 187.4 51.7 191.1 68.5C196.7 98.2 198.6 122.4 198.6 148.4C198.6 198.7 157.7 234 100 234Z";
const GLARE =
    "M27.5 146.6C27.5 120.5 34.9 100.1 46.1 83.3M32.1 172.6L33 174.5M105.6 27.5C109.3 20.1 114.9 12.7 120.5 8.9";
const MIDDLE = { x: 100, y: 124 };
/** The box around the shell. */
const BOX = { left: 3, top: -14, width: 196, height: 248 } as const;
const COLUMNS = 5;
const ROWS = 6;
const GRAVITY = 760;
/** Nothing flies up faster, or it would leave the picture. */
const HIGHEST = 270;

/** The outline of the ice. */
export function iceOutline(): Point[] {
    return pointsOn(SHELL, 120);
}

/** Where something that comes from there hits the ice. */
export function hitFrom(outline: readonly Point[], { x, y }: Point): Point {
    const [dx, dy] = [x - MIDDLE.x, y - MIDDLE.y];
    const aside = (point: Point): number => abs((point.x - MIDDLE.x) * dy - (point.y - MIDDLE.y) * dx);
    const isAhead = (point: Point): boolean => (point.x - MIDDLE.x) * dx + (point.y - MIDDLE.y) * dy > 0;

    return outline.filter(isAhead).sort((a, b) => aside(a) - aside(b))[0] ?? MIDDLE;
}

/** The part of a shape that lies in a triangle. */
function cut(shape: readonly Point[], triangle: readonly Point[]): Point[] {
    const center = middleOf(triangle);

    return triangle.reduce<Point[]>(
        (left, a, i) => {
            const b = triangle[(i + 1) % triangle.length] ?? a;
            const side = ({ x, y }: Point): number => (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
            const inside = Math.sign(side(center));

            return left.flatMap((point, j) => {
                const next = left[(j + 1) % left.length] ?? point;
                const [here, there] = [side(point) * inside, side(next) * inside];
                const kept = here >= 0 ? [point] : [];

                if (here >= 0 === there >= 0) {
                    return kept;
                }

                const k = here / (here - there);

                return [
                    ...kept,
                    { x: point.x + (next.x - point.x) * k, y: point.y + (next.y - point.y) * k },
                ];
            });
        },
        [...shape],
    );
}

function middleOf(points: readonly Point[]): Point {
    return {
        x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
        y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
    };
}

/** A jagged line from where it was hit to somewhere near the middle, thinner towards its end. */
function crackFrom(hit: Point, long: number): Point[] {
    const angle = Math.atan2(MIDDLE.y - hit.y, MIDDLE.x - hit.x) + between(-0.5, 0.5);
    const points = [hit];
    let { x, y } = hit;

    for (let i = 0; i < 4; i++) {
        const turn = angle + (i % 2 === 0 ? 1 : -1) * between(0.25, 0.65);
        x += (cos(turn) * long) / 4;
        y += (sin(turn) * long) / 4;
        points.push({ x, y });
    }

    return points;
}

interface Splinter {
    points: Point[];
    at: Point;
    vx: number;
    vy: number;
    spin: number;
    color: string;
}

/** The whole shell in pieces that fit together, until they fly. */
function splinters(outline: readonly Point[]): Splinter[] {
    const grid = Array.from({ length: ROWS + 1 }, (_, row) =>
        Array.from({ length: COLUMNS + 1 }, (_, column) => ({
            x: BOX.left + (BOX.width * column) / COLUMNS + (column % COLUMNS === 0 ? 0 : between(-12, 12)),
            y: BOX.top + (BOX.height * row) / ROWS + (row % ROWS === 0 ? 0 : between(-12, 12)),
        })),
    );
    const corner = (row: number, column: number): Point => grid[row]?.[column] ?? MIDDLE;

    return Array.from({ length: ROWS * COLUMNS * 2 }, (_, i) => {
        const [row, column] = [Math.floor(i / 2 / COLUMNS), Math.floor(i / 2) % COLUMNS];
        const [a, b] = [corner(row, column), corner(row + 1, column + 1)];

        return cut(outline, [a, b, i % 2 === 0 ? corner(row, column + 1) : corner(row + 1, column)]);
    })
        .filter((points) => points.length > 2)
        .map((points, i) => {
            const at = middleOf(points);
            const [dx, dy] = [at.x - MIDDLE.x, at.y - MIDDLE.y - 20];
            const far = hypot(dx, dy);
            // What was right in front of the flame leaves it to either side.
            const angle = far < 45 ? (i % 2) * PI + between(-0.4, 0.4) : Math.atan2(dy, dx);
            const speed = between(200, 380);

            return {
                points,
                at,
                vx: cos(angle) * speed,
                vy: max(-HIGHEST, sin(angle) * speed - between(40, 160)),
                spin: between(-7, 7),
                color: SPLINTERS[Math.floor(between(0, SPLINTERS.length))] ?? FACE,
            };
        });
}

/** When something hits the ice, in seconds, and where. */
interface Hit extends Point {
    at: number;
}

export interface Ice {
    /** How far the hits push it right now. */
    shake(s: number, age: number): Point;
    /** The ice without what is in it. */
    back(): void;
    /** What lies over the flame in it: `warm` goes from 0 to 1 as it thaws. */
    front(s: number, age: number, warm: number, glow: string): void;
    /** It bursts and falls, `age` seconds in. */
    burst(age: number): void;
}

/** Ice around the flame. Every hit leaves a crack. Its pieces are gone by `bottom`, where the picture ends. */
export function ice(
    g: CanvasRenderingContext2D,
    outline: readonly Point[],
    hits: readonly Hit[],
    bottom: number,
): Ice {
    const shell = new Path2D(SHELL);
    const glare = new Path2D(GLARE);
    const cracks = hits.map((hit) => ({
        at: hit.at,
        points: crackFrom(hit, between(70, 110) * (hits.length > 12 ? 0.75 : 1)),
        chips: [0, 1, 2].map(() => ({
            vx: (hit.x - MIDDLE.x) * between(0.6, 1.8) + between(-40, 40),
            vy: (hit.y - MIDDLE.y) * between(0.6, 1.4) - between(20, 110),
            r: between(3, 6.5),
        })),
    }));
    const pieces = splinters(outline);

    const line = (points: readonly Point[], long: number): void => {
        g.beginPath();

        for (const [i, { x, y }] of points.entries()) {
            const before = points[i - 1];
            const k = min(1, max(0, long * (points.length - 1) - i + 1));

            if (!before) {
                g.moveTo(x, y);
            } else if (k > 0) {
                g.lineTo(before.x + (x - before.x) * k, before.y + (y - before.y) * k);
            }
        }

        g.stroke();
    };

    return {
        shake(s, age) {
            const push = { x: 0, y: 0 };

            for (const { at, x, y } of hits) {
                const since = s - at;

                if (since > 0 && since < 0.5) {
                    const by = 0.05 * exp(-11 * since) * cos(34 * since);
                    push.x += (MIDDLE.x - x) * by;
                    push.y += (MIDDLE.y - y) * by;
                }
            }

            // It trembles just before it gives way.
            const near = max(0, min(1, (age + 0.4) / 0.4));

            return { x: push.x + 2.4 * near * sin(s * 95), y: push.y + 1.2 * near * cos(s * 80) };
        },

        back() {
            g.save();
            g.translate(0, 9);
            g.fillStyle = EDGE;
            g.fill(shell);
            g.restore();
            g.fillStyle = FACE;
            g.fill(shell);
        },

        front(s, age, warm, glow) {
            const there = g.globalAlpha;
            g.globalAlpha = there * (0.38 - 0.26 * warm);
            g.fillStyle = FACE;
            g.fill(shell);
            g.globalAlpha = there;

            g.save();
            g.lineJoin = "round";
            g.lineCap = "round";
            g.strokeStyle = LIGHT;
            g.lineWidth = 11;
            g.stroke(glare);
            g.clip(shell);

            // They run on through the whole shell at the end, with the light of the flame behind them.
            const last = max(0, min(1, (age + 0.3) / 0.3));

            for (const { at, points } of cracks) {
                const long = max(0, min(1, (s - at) / 0.11));

                if (long > 0) {
                    g.globalAlpha = there * 0.9;
                    g.strokeStyle = glow;
                    g.lineWidth = 3.4 + 6 * last;
                    line(points, long);
                    g.globalAlpha = there;
                    g.strokeStyle = "#fff";
                    g.lineWidth = 2.6 + 1.4 * last;
                    line(points, long);
                }
            }

            g.restore();

            for (const { at, points, chips } of cracks) {
                const since = s - at;
                const [from] = points;

                if (from && since > 0 && since < 0.5) {
                    g.globalAlpha = there * (1 - since / 0.5);
                    g.fillStyle = LIGHT;

                    for (const { vx, vy, r } of chips) {
                        const [x, y] = [
                            from.x + vx * since,
                            from.y + vy * since + (GRAVITY / 2) * since ** 2,
                        ];
                        g.beginPath();
                        g.moveTo(x, y - r);
                        g.lineTo(x + r, y + r * 0.6);
                        g.lineTo(x - r * 0.8, y + r);
                        g.fill();
                    }
                }
            }

            g.globalAlpha = there;
        },

        burst(age) {
            const k = age / 0.95;

            if (k >= 1) {
                return;
            }

            for (const { points, at, vx, vy, spin, color } of pieces) {
                const y = at.y + vy * age + (GRAVITY / 2) * age * age;
                g.save();
                g.globalAlpha =
                    (1 - max(0, (k - 0.35) / 0.65) ** 1.4) * max(0, min(1, (bottom - 20 - y) / 60));
                g.translate(at.x + vx * age, y);
                g.rotate(min(spin * age, 2 * PI));
                g.scale(1 - 0.45 * k, 1 - 0.45 * k);
                g.fillStyle = color;
                g.beginPath();

                for (const { x, y } of points) {
                    g.lineTo(x - at.x, y - at.y);
                }

                g.closePath();
                g.fill();
                g.restore();
            }

            g.globalAlpha = 1;
        },
    };
}
