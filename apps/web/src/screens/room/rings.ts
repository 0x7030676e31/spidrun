/** Digits stand this far apart around a circle, and circles this far from each other, in px. */
const APART = 19;
const BETWEEN = 34;
/** Room for the digits outside the outermost circle. */
const EDGE = 14;

/** Half the side of the square that holds four circles of digits, the smallest of `radius`. */
export function ringsHalf(radius: number): number {
    return Math.ceil(radius + 3 * BETWEEN + EDGE);
}

/** Draws every other circle of pi's digits on one canvas, so two canvases turning opposite ways are enough. */
export function drawRings(
    canvas: HTMLCanvasElement,
    { digits, radius, color, first }: { digits: string; radius: number; color: string; first: 0 | 1 },
): void {
    const g = canvas.getContext("2d");
    const half = ringsHalf(radius);
    const sharp = Math.min(2, devicePixelRatio || 1);

    if (!g) {
        return;
    }

    canvas.width = canvas.height = half * 2 * sharp;
    g.scale(sharp, sharp);
    g.translate(half, half);
    g.font = "700 16px 'JetBrains Mono', monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = color;

    for (const ring of [first, first + 2]) {
        const away = radius + ring * BETWEEN;
        const places = Math.floor((2 * Math.PI * away) / APART);
        g.globalAlpha = 0.34 - 0.07 * ring;

        for (let i = 0; i < places; i++) {
            g.save();
            g.rotate((2 * Math.PI * i) / places);
            g.fillText(digits.charAt((ring * 40 + i) % digits.length), 0, -away);
            g.restore();
        }
    }
}
