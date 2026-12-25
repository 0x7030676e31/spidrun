import { createSignal } from "solid-js";

import { outside } from "../outside/plugin";

const KEY = "spidrun:camera";
/** How far from the middle of the screen it still counts as in the middle, in px. */
const ASIDE = 12;

const [gap, setGap] = createSignal(Number(localStorage.getItem(KEY)) || null);

/** How wide the camera is when it is in the middle of the screen's upper edge, in px. Null without one. */
export const cameraGap = gap;

/** Asks the phone. What it says is kept, so the next start doesn't have to wait for it. */
export async function findCamera(): Promise<void> {
    const { left = 0, right = 0 } = (await outside()?.camera()) ?? {};
    const isInMiddle = right > left && Math.abs((left + right) / 2 - window.innerWidth / 2) < ASIDE;
    const found = isInMiddle ? Math.ceil(right - left) : null;

    if (found) {
        localStorage.setItem(KEY, String(found));
    } else {
        localStorage.removeItem(KEY);
    }

    setGap(found);
}
