import type { PiDigits } from "@spidrun/core";

/** Along a circle from one digit to the next, and from one circle to the next. In px. */
const [PITCH, APART] = [40, 56];
const FAINT = 0.13;

/** Whole circles of pi around a point, out to every corner of the picture. White, for `tinted` to color. */
export function drawCircles(
    g: CanvasRenderingContext2D,
    pi: PiDigits,
    { x, y, scale }: { x: number; y: number; scale: number },
): void {
    // In units that grow with him, so a tall picture has the same pattern.
    const [width, height] = [g.canvas.width / scale, g.canvas.height / scale];
    const [midX, midY] = [x / scale, y / scale];
    const far = Math.hypot(Math.max(midX, width - midX), Math.max(midY, height - midY));
    let next = 0;

    g.save();
    g.scale(scale, scale);
    g.fillStyle = "#fff";
    g.globalAlpha = FAINT;
    g.font = `800 ${Math.round(PITCH * 0.94)}px 'JetBrains Mono', monospace`;
    const base = g.getTransform();

    for (let radius = APART; radius < far + APART; radius += APART) {
        const many = Math.round((2 * Math.PI * radius) / PITCH);

        for (let i = 0; i < many; i++, next++) {
            const turn = (2 * Math.PI * i) / many;
            const [right, down] = [midX + radius * Math.sin(turn), midY - radius * Math.cos(turn)];

            if (right > -PITCH && right < width + PITCH && down > -PITCH && down < height + PITCH) {
                g.setTransform(base);
                g.translate(right, down);
                g.rotate(turn);
                g.fillText(String(pi.at((next % pi.length) + 1)), 0, 0);
            }
        }
    }

    g.restore();
}
