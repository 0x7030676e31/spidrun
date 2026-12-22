import { isCalm } from "../../lib/motion";

/** A digit on the screen and where it stands. */
export interface Spot {
    digit: string;
    x: number;
    y: number;
}

/** Where the digits just typed are, before their screen goes away. */
export function spotsOnScreen(): Spot[] {
    return [...document.querySelectorAll<HTMLElement>("[data-pos][data-look=typed]")].map((el) => {
        const box = el.getBoundingClientRect();

        return { digit: el.textContent ?? "", x: box.left + box.width / 2, y: box.top + box.height / 2 };
    });
}

export const GATHER_MS = 1240;
const FRAMES = 26;
/** Three circles, by how many digits they hold and how wide they are: 100 digits close to the same distance apart. */
const CIRCLES = [
    [24, 0.56],
    [33, 0.77],
    [43, 1],
] as const;

const soft = (k: number): number => 1 - (1 - k) ** 3;

/** The digits leave their lines, circle once around the middle of `layer` and fall into it. */
export function gather(layer: HTMLElement, spots: readonly Spot[]): void {
    if (isCalm()) {
        return;
    }

    const box = layer.getBoundingClientRect();
    const [midX, midY] = [box.left + box.width / 2, box.top + box.height / 2];
    const wide = Math.min(window.innerWidth / 2 - 18, 172);
    const places = CIRCLES.flatMap(([digits, share], circle) =>
        Array.from({ length: digits }, (_, i) => ({
            angle: (i / digits) * 2 * Math.PI - Math.PI / 2,
            radius: wide * share,
            way: circle % 2 === 1 ? -1 : 1,
        })),
    );

    for (const [i, spot] of spots.entries()) {
        const place = places[i % places.length];

        if (!place) {
            continue;
        }

        const digit = document.createElement("span");
        digit.textContent = spot.digit;
        layer.append(digit);

        const delay = i * 1.6;
        const frames = Array.from({ length: FRAMES + 1 }, (_, frame): Keyframe => {
            const k = frame / FRAMES;
            const out = soft(Math.min(1, k / 0.46));
            const into = Math.max(0, (k - 0.46) / 0.54) ** 2.2;
            const turn = place.angle + place.way * (0.9 * k + 1.9 * into);
            const radius = place.radius * (1 - into);
            const from = [spot.x - midX, spot.y - midY] as const;
            const x = from[0] + (radius * Math.cos(turn) - from[0]) * out;
            const y = from[1] + (radius * Math.sin(turn) - from[1]) * out;

            return {
                transform: `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(1 - 0.72 * into).toFixed(3)})`,
                opacity: into > 0.86 ? (1 - into) / 0.14 : 1,
            };
        });

        digit.animate(frames, { duration: GATHER_MS - delay, delay, fill: "both" }).onfinish = () =>
            digit.remove();
    }
}
