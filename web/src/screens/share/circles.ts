import type { PiDigits } from "@spidrun/core";

/** Along a circle from one place to the next, and from one circle to the next. In px. */
const [PITCH, APART] = [40, 56];
/** The first circle that isn't hidden by Rho, and the last one that reaches into the corners of a square picture. */
export const [FIRST, LAST] = [5, 12];
/** With so many digits the first circle is full, and ten times as many fill so many more. */
const [FULL, MORE] = [60, 2.3];
/** The last circle never closes, so there is always more to come. */
const MOST = LAST + 0.75;
/** Places come in dozens, so every second, third and fourth one goes around evenly. */
const DOZEN = 12;
/** The most places on the first circle when it is for a few digits only. */
const ROOMY = 56;
const [DIGIT, DOT] = [0.62, 0.13];

/** How the circle that isn't full yet is taken, the same on both sides, from most places to fewest. */
const PATTERNS: readonly (readonly [share: number, has: (place: number) => boolean])[] = [
    [3 / 4, (i) => i % 4 !== 2],
    [2 / 3, (i) => i % 3 !== 0],
    [1 / 2, (i) => i % 2 === 0],
    [1 / 3, (i) => i % 3 === 0],
    [1 / 4, (i) => i % 4 === 0],
    [1 / 6, (i) => i % 6 === 0],
    [1 / 12, (i) => i % 12 === 0],
];

const placesOn = (circle: number): number =>
    Math.round((2 * Math.PI * circle * APART) / PITCH / DOZEN) * DOZEN;

/** The position in pi at each place of a circle, clockwise from the top. Null for a dot. */
export type Circle = readonly (number | null)[];

/**
 * What is on each circle, from the middle out. Every digit was typed, and the last one is the last one typed. `typed` is
 * null for what isn't a number of digits; then `progress` tells how many circles are taken.
 */
export function circlesOf(many: number, typed: number | null, progress: number): Circle[] {
    const circles = Array.from({ length: many }, (_, i) => i + 1);
    const dots = (circle: number): Circle => Array.from({ length: placesOn(circle) }, () => null);

    // A few digits have the first circle for themselves.
    if (typed !== null && typed < placesOn(FIRST)) {
        const each = Math.floor(ROOMY / Math.max(1, typed));

        return circles.map((circle) =>
            circle < FIRST
                ? []
                : circle > FIRST || typed === 0
                  ? dots(circle)
                  : Array.from({ length: typed * each }, (_, i) => (i % each === 0 ? i / each + 1 : null)),
        );
    }

    const reach =
        typed === null
            ? FIRST + progress * (MOST - FIRST)
            : Math.min(MOST, Math.max(FIRST, FIRST + MORE * Math.log10(typed / FULL)));
    const full = Math.floor(reach);
    const has = PATTERNS.find(([share]) => share <= reach - full)?.[1];
    const places = circles.map((circle) =>
        Array.from(
            { length: placesOn(circle) },
            (_, i) => circle <= full || (circle === full + 1 && (has?.(i) ?? false)),
        ),
    );
    const taken = places.flat().filter(Boolean).length;
    let pos = (typed ?? taken) - taken;

    return places.map((circle, i) => {
        const isWhole = pos >= 0;
        const marks = circle.map((isTaken) => (isTaken ? ++pos : null));

        // Behind Rho, what there aren't enough digits for stays empty.
        return i + 1 < FIRST && !isWhole ? [] : marks;
    });
}

/** Draws either the digits or the dots of whole circles around a point, out to every corner. White, for `tinted` to color. */
export function drawCircles(
    g: CanvasRenderingContext2D,
    pi: PiDigits,
    what: "digits" | "dots",
    { typed, progress }: { typed: number | null; progress: number },
    { x, y, scale }: { x: number; y: number; scale: number },
): void {
    // In units that grow with him, so a tall picture has the same pattern.
    const [width, height] = [g.canvas.width / scale, g.canvas.height / scale];
    const [midX, midY] = [x / scale, y / scale];
    const far = Math.hypot(Math.max(midX, width - midX), Math.max(midY, height - midY));

    g.save();
    g.scale(scale, scale);
    g.fillStyle = "#fff";
    g.globalAlpha = what === "digits" ? DIGIT : DOT;
    g.font = `800 ${Math.round(PITCH * 0.94)}px 'JetBrains Mono', monospace`;
    const base = g.getTransform();

    for (const [c, circle] of circlesOf(Math.ceil(far / APART), typed, progress).entries()) {
        const radius = APART * (c + 1);

        for (const [i, pos] of circle.entries()) {
            const turn = (2 * Math.PI * i) / circle.length;
            const [right, down] = [midX + radius * Math.sin(turn), midY - radius * Math.cos(turn)];
            const isSeen = right > -PITCH && right < width + PITCH && down > -PITCH && down < height + PITCH;

            if (!isSeen || (pos === null) !== (what === "dots")) {
                continue;
            }

            g.setTransform(base);
            g.translate(right, down);
            g.rotate(turn);

            if (pos === null) {
                g.beginPath();
                g.arc(0, 0, 4, 0, 2 * Math.PI);
                g.fill();
            } else {
                g.fillText(String(pi.at(((pos - 1) % pi.length) + 1)), 0, 0);
            }
        }
    }

    g.restore();
}
