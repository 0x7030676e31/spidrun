import type { Worn } from "@spidrun/core";

import { engrave, fontsReady, pictureOf } from "../lib/picture";
import { Flag } from "../ui/Flag";
import { Gem } from "../ui/Gem";
import { FreezeArt } from "../ui/rewardArt";
import { type RhoMood, rhoArt } from "../ui/rhoArt";
import { costumeOf } from "../ui/wearArt";

const SIZE = 288;
/** All of Rho's faces a widget can have. */
const MOODS: readonly RhoMood[] = ["proud", "waving", "happy", "thinking", "worried", "angry", "sleepy"];

/** Draws it as a PNG in base64. */
async function pngOf(
    picture: HTMLImageElement,
    width: number,
    height: number,
    also?: (g: CanvasRenderingContext2D) => void,
): Promise<string> {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext("2d");
    g?.drawImage(picture, 0, 0, width, height);

    if (g) {
        also?.(g);
    }

    return canvas.toDataURL("image/png").split(",")[1] ?? "";
}

export async function rhoPictures(worn: Worn): Promise<Record<string, string>> {
    const made = await Promise.all(
        MOODS.map(async (mood) => {
            const art = () => <svg viewBox="0 0 120 120" innerHTML={rhoArt(mood, costumeOf(worn))} />;

            return [mood, await pngOf(await pictureOf(art, SIZE), SIZE, SIZE)] as const;
        }),
    );

    return Object.fromEntries(made);
}

export async function gemPicture(level: number): Promise<Record<string, string>> {
    await fontsReady();
    const gem = await pictureOf(() => <Gem level={level} />, SIZE);

    return { gem: await pngOf(gem, SIZE, SIZE, (g) => engrave(g, level, SIZE / 2, SIZE / 2, SIZE)) };
}

export async function otherPictures(): Promise<Record<string, string>> {
    return {
        flag: await pngOf(await pictureOf(() => <Flag />, 102, 138), 102, 138),
        freeze: await pngOf(await pictureOf(() => <FreezeArt />, 120, 132), 120, 132),
    };
}
