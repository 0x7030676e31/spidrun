import type { JSX } from "solid-js";
import { render } from "solid-js/web";

import { ENGRAVING } from "../ui/gemArt";

export const fontsReady = (): Promise<unknown> =>
    Promise.all(["1000 100px Nunito", "800 100px 'JetBrains Mono'"].map((font) => document.fonts.load(font)));

/** A drawing of the app as a picture. What the page's own styles do to it doesn't reach that far. */
export async function pictureOf(
    art: () => JSX.Element,
    width: number,
    height = width,
): Promise<HTMLImageElement> {
    const box = document.createElement("div");
    const dispose = render(art, box);
    const svg = box.querySelector("svg");
    const picture = new Image();

    if (svg) {
        for (const text of svg.querySelectorAll("text")) {
            text.remove();
        }

        svg.setAttribute("width", String(width));
        svg.setAttribute("height", String(height));
        picture.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    }

    dispose();
    await picture.decode();

    return picture;
}

/** A gem's number, which `pictureOf` leaves out: text in a picture can't use the app's fonts. */
export function engrave(
    g: CanvasRenderingContext2D,
    level: number,
    x: number,
    y: number,
    size: number,
): void {
    const unit = size / 64;
    const text = String(level);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `900 ${Math.min(ENGRAVING.maxSize, ENGRAVING.width / text.length) * unit}px Nunito, sans-serif`;
    // A light edge first, then the number itself.
    g.fillStyle = ENGRAVING.lip;
    g.fillText(text, x, y + (ENGRAVING.depth - 1) * unit);
    g.fillStyle = ENGRAVING.ink;
    g.fillText(text, x, y - unit);
}
