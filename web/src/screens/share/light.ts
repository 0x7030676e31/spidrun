import { css, isLight, rgbOf, WHITE } from "../../lib/color";
import type { Card } from "./card";

/** The first circle of light, how much further each other one reaches, and how wide its edge fades. In px. */
const [FIRST, FURTHER, FADE] = [300, 165, 64];
const CIRCLES = 5;
const STOPS = 140;

const within = (share: number): number => Math.min(1, Math.max(0, share));
const smooth = (share: number): number => share * share * (3 - 2 * share);

/** How many circles lie over each other this far from the middle. The last one comes in little by little. */
export function lightAt(far: number, progress: number): number {
    let sum = 0;

    for (let i = 0; i < CIRCLES; i++) {
        const there = within(progress * (CIRCLES - 1) - i + 1);
        sum += there * smooth(within((FIRST + FURTHER * i - far) / FADE + 0.5));
    }

    return sum;
}

/** A light behind him, as wide as he got far. */
export function drawLight(
    g: CanvasRenderingContext2D,
    { ink, behind, progress }: Card,
    { x, y, scale }: { x: number; y: number; scale: number },
): void {
    const reach = FIRST + FURTHER * (CIRCLES - 1) + FADE / 2;
    const light = g.createRadialGradient(x, y, 0, x, y, reach * scale);
    const onPaper = behind !== null && isLight(rgbOf(behind.ground));
    const color = onPaper ? WHITE : rgbOf(behind?.ink ?? ink);
    const each = onPaper ? 0.2 : behind ? 0.08 : 0.1;

    for (let i = 0; i <= STOPS; i++) {
        const alpha = 1 - (1 - each) ** lightAt((i / STOPS) * reach, progress);
        light.addColorStop(i / STOPS, css(color, alpha));
    }

    g.fillStyle = light;
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
}
