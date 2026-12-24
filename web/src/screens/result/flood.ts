import { blend, type Rgb, rgbOf, WHITE } from "../../lib/color";
import { isCalm } from "../../lib/motion";
import { part, settle, smooth } from "../../lib/timeline";
import { frontAt, paintRing, paintSky, type Room, roomAround, type Sky, SPREAD } from "../../ui/spreading";

/** The canvas is this much smaller than the page. All on it is soft, and a phone draws it without effort. */
const COARSE = 4;
/** Back into the gem, in ms. */
const BACK = 620;
const RING = 1500;
/** From one ring of light to the next. */
const LATER = 300;

/** 1 for a tenth level, whose gem has a new color, 2 for a hundredth with a new shape, and 3 for a thousandth. */
export type Rank = 1 | 2 | 3;

export interface Flood {
    /** The color of a gem runs out over the whole page, with rings of light for a new shape. */
    spread(rank: Rank, gem: string): void;
    /** And goes back into it. */
    leave(): void;
    stop(): void;
}

function skyOf(rank: Rank, gem: string, page: Rgb): Sky {
    const over = (at: number, color: string, k: number) => [at, blend(page, rgbOf(color), k)] as const;

    switch (rank) {
        case 1:
            return [over(0, gem, 0.6), over(0.7, gem, 0.3), over(1, gem, 0.25)];
        case 2:
            return [
                over(0, "#dcf6ff", 0.5),
                over(0.3, "#7fa4f5", 0.46),
                over(0.68, "#ba8cf0", 0.34),
                over(1, "#ba8cf0", 0.26),
            ];
        case 3:
            return [
                over(0, "#fff2bb", 0.55),
                over(0.34, "#ba8cf0", 0.42),
                over(0.72, "#7ce3ff", 0.3),
                over(1, "#ba8cf0", 0.24),
            ];
    }
}

/** What a larger level does to the page around its gem. `prop` is where the gem is. */
export function flood(canvas: HTMLCanvasElement, prop: HTMLElement): Flood {
    const g = canvas.getContext("2d");
    const page = rgbOf(getComputedStyle(canvas).getPropertyValue("--bg").trim());
    let room: Room = roomAround(0, 0, 1, 1);
    /** The skies on their way out, the last one on top, and since when all of them go back. */
    let skies: { sky: Sky; since: number }[] = [];
    let leaving: number | null = null;
    let rings: { color: Rgb; since: number }[] = [];
    let frame = 0;

    const paint = (now: number): void => {
        if (!g) {
            return;
        }

        g.setTransform(1 / COARSE, 0, 0, 1 / COARSE, 0, 0);
        g.clearRect(0, 0, room.width, room.height);
        const back = leaving === null ? 1 : 1 - smooth(part(now - leaving, 0, BACK));

        for (const { sky, since } of skies) {
            paintSky(g, room, sky, Math.min(frontAt(room.full, now - since), room.full * back));
        }

        for (const { color, since } of rings) {
            const k = part(now - since, 0, RING);

            if (k > 0) {
                const far = prop.offsetWidth * (0.4 + 2.1 * settle(k));
                paintRing(g, room, color, far, 12 + 16 * k, 0.75 * (1 - k) ** 1.4);
            }
        }
    };

    const step = (now: number): void => {
        rings = rings.filter(({ since }) => now - since < RING);
        const whole = skies.filter(({ since }) => now - since >= SPREAD).at(-1);
        skies = whole ? skies.slice(skies.indexOf(whole)) : skies;

        if (leaving !== null && now - leaving >= BACK) {
            skies = [];
            leaving = null;
        }

        paint(now);
        const isStill = rings.length === 0 && leaving === null && skies.every((one) => one === whole);
        frame = isStill ? 0 : requestAnimationFrame(step);
    };

    const wake = (): void => {
        frame ||= requestAnimationFrame(step);
    };

    const measure = (): void => {
        const [box, around] = [prop.getBoundingClientRect(), canvas.getBoundingClientRect()];
        canvas.width = Math.ceil(around.width / COARSE);
        canvas.height = Math.ceil(around.height / COARSE);
        room = roomAround(
            box.left - around.left + box.width / 2,
            box.top - around.top + box.height / 2,
            around.width,
            around.height,
        );
        paint(performance.now());
    };

    const sized = new ResizeObserver(measure);
    sized.observe(canvas);
    measure();

    return {
        spread(rank, gem) {
            const now = performance.now();
            const calm = isCalm();
            // The page may still have been on its way in the first time.
            measure();
            skies = leaving === null ? skies : [];
            leaving = null;
            skies.push({ sky: skyOf(rank, gem, page), since: calm ? now - SPREAD : now });

            if (!calm && rank > 1) {
                const color = blend(rgbOf(gem), WHITE, 0.6);
                rings.push(...Array.from({ length: rank }, (_, i) => ({ color, since: now + i * LATER })));
            }

            wake();
        },

        leave() {
            if (skies.length > 0 && leaving === null) {
                leaving = performance.now() - (isCalm() ? BACK : 0);
                wake();
            }
        },

        stop() {
            sized.disconnect();
            cancelAnimationFrame(frame);
        },
    };
}
