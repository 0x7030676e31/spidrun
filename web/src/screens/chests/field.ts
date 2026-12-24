import type { Tier } from "@spidrun/core";

import { isCalm } from "../../lib/motion";
import { part, smooth } from "../../lib/timeline";

/** Where a digit is around the chest: how far, at which angle, how large and how clearly it is seen. */
interface Place {
    far: number;
    angle: number;
    size: number;
    alpha: number;
}

/** A circle of digits around the chest. It turns by `speed` radians a second. */
interface Circle extends Omit<Place, "angle"> {
    many: number;
    speed: number;
}

interface Digit {
    value: number;
    /** Its circle, counted from the chest. */
    circle: number;
    /** Its place on that circle. Null for one that fades away. */
    at: number | null;
    /** Where it was when the circles last changed. Null once it has arrived. */
    was: Place | null;
}

type Placed = Digit & { was: Place };

const FULL = 2 * Math.PI;
/** From the middle of the chest to the nearest digits, in px, and how far light runs in 180 ms. */
const NEAR = 108;
const STRIDE = 34;
/** The room of a digit at size 1, and of its picture. */
const DIGIT = 19;
const BOX = 24;
/** Drawn this large, so the big ones stay sharp. */
const LARGE = 1.6;
/** From one chest's circles to the next one's, in ms. Those farther out start a little later. */
const CHANGE = 900;
const LATER = 65;
/** A circle only one of two chests has comes from this far outside, or leaves to there. */
const OUTSIDE = 26;

function circle(far: number, size: number, alpha: number, speed: number): Circle {
    return { far, size, alpha, speed, many: Math.floor((FULL * far) / (DIGIT * size)) };
}

/** Always circles. What tells the chests apart is how many, how close, how large and which way they turn. */
const CIRCLES: Record<Tier, readonly Circle[]> = {
    // Even, one way and the other.
    plain: [
        circle(114, 1, 0.2, 0.035),
        circle(154, 1, 0.16, -0.035),
        circle(194, 1, 0.12, 0.035),
        circle(234, 1, 0.08, -0.035),
    ],
    // Two bands of two.
    silver: [
        circle(112, 0.95, 0.25, 0.05),
        circle(133, 0.95, 0.21, 0.05),
        circle(192, 0.95, 0.17, -0.04),
        circle(213, 0.95, 0.13, -0.04),
    ],
    // Larger and larger, all one way.
    gold: [
        circle(108, 0.8, 0.28, 0.07),
        circle(137, 1.1, 0.24, 0.055),
        circle(178, 1.55, 0.19, 0.04),
        circle(236, 2.1, 0.13, 0.03),
    ],
    // Fine and close, like the cuts of a gem.
    prism: [
        circle(106, 0.78, 0.3, 0.09),
        circle(127, 0.78, 0.26, -0.075),
        circle(148, 0.78, 0.22, 0.065),
        circle(169, 0.78, 0.18, -0.055),
        circle(190, 0.78, 0.14, 0.05),
    ],
    // One large circle between two fine bands.
    crown: [
        circle(106, 0.78, 0.26, -0.06),
        circle(125, 0.78, 0.26, -0.06),
        circle(163, 1.9, 0.32, 0.05),
        circle(203, 0.78, 0.18, -0.045),
        circle(222, 0.78, 0.14, -0.045),
    ],
};

/** The short way around. */
const nearest = (angle: number): number => angle - FULL * Math.round(angle / FULL);

const angleOf = ({ many, speed }: Circle, at: number, now: number): number =>
    (FULL * at) / many + (speed * now) / 1000;

const mod = (n: number, by: number): number => ((n % by) + by) % by;

/** Each digit drawn once in white; drawing a letter anew for every digit and frame is slow. */
function digitPictures(sharp: number): HTMLCanvasElement[] {
    return Array.from({ length: 10 }, (_, digit) => {
        const picture = document.createElement("canvas");
        const g = picture.getContext("2d");
        picture.width = picture.height = Math.ceil(BOX * sharp);

        if (g) {
            g.scale(sharp, sharp);
            g.font = "700 16px 'JetBrains Mono', monospace";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillStyle = "#fff";
            g.fillText(String(digit), 12, 12);
        }

        return picture;
    });
}

/** How the last chest left the digits, for the one that follows it. */
let left: { tier: Tier; digits: Digit[] } | null = null;

export interface Field {
    /** The digits leave for the circles of another chest, from wherever they are by now. */
    turn(tier: Tier): void;
    /** Light runs outward through them. */
    wave(strength: number): void;
    stop(): void;
}

/**
 * Pi's digits in circles around the chest, set differently for each kind. The clock is the page's, so the next chest
 * finds them where the last one left them.
 */
export function digitField(
    canvas: HTMLCanvasElement,
    prop: HTMLElement,
    pi: string,
    tier: Tier,
    follows: boolean,
): Field {
    const g = canvas.getContext("2d");
    const calm = isCalm();
    const sharp = Math.min(2, devicePixelRatio || 1);
    let pictures = digitPictures(LARGE * sharp);
    let circles = CIRCLES[tier];
    let since = 0;
    let waves: { since: number; strength: number }[] = [];
    let [x, y] = [0, 0];
    let frame = 0;

    if (!g) {
        return { turn() {}, wave() {}, stop() {} };
    }

    const fresh = (): Digit[] => {
        let i = 0;

        return circles.flatMap(({ many }, line) =>
            Array.from({ length: many }, (_, at) => ({
                value: Number(pi.charAt(i++ % pi.length)),
                circle: line,
                at,
                was: null,
            })),
        );
    };

    let digits = follows && left?.tier === tier ? left.digits : fresh();

    const placeAt = ({ circle: line, at, was }: Digit, now: number): Place => {
        const ring = circles[line];
        const to: Place =
            ring && at !== null
                ? { ...ring, angle: angleOf(ring, at, now) }
                : {
                      far: ring?.far ?? (was?.far ?? NEAR) + OUTSIDE,
                      size: ring?.size ?? was?.size ?? 1,
                      angle: was?.angle ?? 0,
                      alpha: 0,
                  };

        if (!was) {
            return to;
        }

        // The same for a whole circle, so it stays one on the way.
        const way = part(now - since, LATER * Math.min(4, line), CHANGE - 4 * LATER);
        const k = smooth(way);
        // Those that go make room before the others close up, and those that come wait until there is some.
        const shown = smooth(
            at === null ? part(way, 0, 0.35) : was.alpha === 0 ? part(way, 0.55, 0.45) : way,
        );

        return {
            far: was.far + (to.far - was.far) * k,
            size: was.size + (to.size - was.size) * k,
            angle: was.angle + nearest(to.angle - was.angle) * k,
            alpha: was.alpha + (to.alpha - was.alpha) * shown,
        };
    };

    /** The digits of one circle spread over the places of another. Those too many fade away, those missing come in. */
    const respread = (old: readonly Placed[], line: number, now: number): Digit[] => {
        const ring = circles[line];
        const going = old.filter(({ at }) => at !== null).sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
        const gone = old.filter(({ at, was }) => at === null && was.alpha > 0.005);

        if (!ring) {
            return [...going.map((digit) => ({ ...digit, at: null })), ...gone];
        }

        const first = going[0];
        const step = FULL / ring.many;
        const shift = first ? Math.round(nearest(first.was.angle - angleOf(ring, 0, now)) / step) : 0;
        const taken = new Map<number, Digit>();
        const [from, to] = [going.length, ring.many];

        for (let n = 0; n < Math.min(from, to); n++) {
            const digit = going[from > to ? Math.round((n * from) / to) % from : n];
            const at = mod((from > to ? n : Math.round((n * to) / from)) + shift, to);

            if (digit) {
                taken.set(at, digit);
            }
        }

        const kept = new Set(taken.values());
        const come = Array.from({ length: to }, (_, at): Digit => {
            const digit = taken.get(at);

            return digit
                ? { ...digit, at }
                : {
                      value: Number(pi.charAt((line * 37 + at) % pi.length)),
                      circle: line,
                      at,
                      was: {
                          far: first?.was.far ?? ring.far + OUTSIDE,
                          size: first?.was.size ?? ring.size,
                          angle: angleOf(ring, at, now),
                          alpha: 0,
                      },
                  };
        });

        return [
            ...come,
            ...going.filter((digit) => !kept.has(digit)).map((digit) => ({ ...digit, at: null })),
            ...gone,
        ];
    };

    const paint = (now: number): void => {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, canvas.width, canvas.height);

        if (since > 0 && now - since > CHANGE) {
            since = 0;
            digits = digits.filter(({ at }) => at !== null).map((digit) => ({ ...digit, was: null }));
        }

        waves = waves.filter((one) => now - one.since < 1600);

        for (const digit of digits) {
            const { far, size, angle, alpha } = placeAt(digit, now);
            const line = (far - NEAR) / STRIDE;
            const light = waves.reduce(
                (sum, one) =>
                    sum + one.strength * Math.exp(-(((now - one.since) / 180 - line - 0.6) ** 2) * 1.1),
                0,
            );
            const picture = pictures[digit.value];
            // Light brings out what is there, so one that has faded away stays gone.
            const seen = Math.min(1, alpha + light * Math.min(1, alpha / 0.08));

            if (!picture || seen < 0.01) {
                continue;
            }

            const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
            const scale = size * sharp;
            g.setTransform(
                cos * scale,
                sin * scale,
                -sin * scale,
                cos * scale,
                (x + far * sin) * sharp,
                (y - far * cos) * sharp,
            );
            g.globalAlpha = seen;
            g.drawImage(picture, -BOX / 2, -BOX / 2, BOX, BOX);
        }
    };

    const step = (now: number): void => {
        paint(now);
        frame = requestAnimationFrame(step);
    };

    const measure = (): void => {
        const box = prop.getBoundingClientRect();
        const around = canvas.getBoundingClientRect();
        canvas.width = Math.round(canvas.clientWidth * sharp);
        canvas.height = Math.round(canvas.clientHeight * sharp);
        x = box.left - around.left + box.width / 2;
        y = box.top - around.top + box.height / 2;
        paint(performance.now());
    };

    const sized = new ResizeObserver(measure);
    sized.observe(canvas);
    measure();
    // Drawn before its font was there, a digit would stay in another one.
    void document.fonts.load("700 16px 'JetBrains Mono'").then(() => {
        pictures = digitPictures(LARGE * sharp);
        paint(performance.now());
    });

    if (!calm) {
        frame = requestAnimationFrame(step);
    }

    return {
        turn(next) {
            const now = performance.now();
            const placed = digits.map((digit): Placed => ({ ...digit, was: placeAt(digit, now) }));
            const lines = Math.max(circles.length, CIRCLES[next].length);
            tier = next;
            circles = CIRCLES[next];

            if (calm) {
                digits = fresh();
                paint(now);
                return;
            }

            since = now;
            digits = Array.from({ length: lines }, (_, line) =>
                respread(
                    placed.filter((digit) => digit.circle === line),
                    line,
                    now,
                ),
            ).flat();
        },

        wave(strength) {
            if (!calm) {
                waves.push({ since: performance.now(), strength });
            }
        },

        stop() {
            left = {
                tier,
                digits: digits.filter(({ at }) => at !== null).map((digit) => ({ ...digit, was: null })),
            };
            sized.disconnect();
            cancelAnimationFrame(frame);
        },
    };
}
