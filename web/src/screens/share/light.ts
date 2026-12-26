import { css, isLight, rgbOf, WHITE } from "../../lib/color";
import type { Card } from "./card";

/** How far each circle of light reaches, and how wide its edge fades. In px. */
const [REACHES, FADE] = [[300, 465], 64];
const FAR = 500;
const STOPS = 80;

const within = (share: number): number => Math.min(1, Math.max(0, share));
const smooth = (share: number): number => share * share * (3 - 2 * share);
/** How many circles of light lie over each other this far from the middle. */
const lightAt = (far: number): number =>
    REACHES.reduce((sum, reach) => sum + smooth(within((reach - far) / FADE + 0.5)), 0);

/** A soft light behind him. */
export function drawLight(
    g: CanvasRenderingContext2D,
    { ink, behind }: Card,
    { x, y, scale }: { x: number; y: number; scale: number },
): void {
    const light = g.createRadialGradient(x, y, 0, x, y, FAR * scale);
    const onPaper = behind !== null && isLight(rgbOf(behind.ground));
    const color = onPaper ? WHITE : rgbOf(behind?.ink ?? ink);
    const each = onPaper ? 0.2 : behind ? 0.08 : 0.1;

    for (let i = 0; i <= STOPS; i++) {
        light.addColorStop(i / STOPS, css(color, 1 - (1 - each) ** lightAt((i / STOPS) * FAR)));
    }

    g.fillStyle = light;
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
}
