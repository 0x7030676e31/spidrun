import { isCalm } from "../../lib/motion";
import { between } from "../../lib/random";
import { part, settle, smooth } from "../../lib/timeline";

type Thing = "coin" | "chest";

/** How long all of them take to come out, how long they hang there and how soon one flies off after another, in ms. */
const PACES = {
    whole: { out: 420, hang: 90, next: 75, fly: 540 },
    /** While more of them follow. */
    brief: { out: 260, hang: 0, next: 45, fly: 460 },
} as const;

export type Pace = keyof typeof PACES;

/** How large each is in px, and how often it turns around on the way. */
const LOOK = {
    coin: { size: 28, turns: 1.5 },
    chest: { size: 60, turns: 0 },
} as const;
const FRAMES = 40;
/** What each leaves behind it: how much later it is in the same place in ms, and how large in px. */
const TAIL = [
    [34, 11],
    [64, 8],
    [92, 5],
] as const;

type Point = readonly [x: number, y: number];

const middle = (el: Element): Point => {
    const { left, top, width, height } = el.getBoundingClientRect();

    return [left + width / 2, top + height / 2];
};

export interface Kind {
    thing: Thing;
    many: number;
    art: Element;
    to: Element;
    /** Called for each as it gets there. */
    land: (nth: number) => void;
}

interface Stream {
    /** In the order they fly in. */
    kinds: readonly Kind[];
    from: Element;
    /** They come out from behind this. */
    behind: Element;
    pace: Pace;
}

/** The coins fill a fan this wide to each side, and a chest above the middle needs so much of it, in radians. */
const [FAN, GAP] = [0.62 * Math.PI, 0.42];

/** Where one comes to rest: how far to the side, and how far out from the edge of `from` in px. */
function placeOf({ thing, many }: Kind, i: number, reach: number, hasChests: boolean): Point {
    const across = many === 1 ? 0 : (2 * i) / (many - 1) - 1;

    if (thing === "chest") {
        return [across * 0.24 * Math.min(3, many - 1), 36];
    }

    const least = hasChests ? GAP : 0;

    return [
        (across < 0 ? -1 : 1) * (least + Math.abs(across) * (FAN - least)) + between(-0.1, 0.1),
        reach * between(0.16, 0.6),
    ];
}

/**
 * Everything bursts out around `from` at once and swoops in one after another without a break, each with a short tail.
 * Returns what takes back those still on their way.
 */
export function stream({ kinds, from, behind, pace }: Stream): () => void {
    const { out: opens, hang, next, fly } = PACES[pace];
    const [x, y] = middle(from);
    const reach = from.clientWidth / 2;
    const flights: Animation[] = [];
    const things: HTMLElement[] = [];

    /** Puts `el` on the page for `ms`, where `frame` says. */
    const send = (
        el: HTMLElement,
        wide: number,
        ms: number,
        delay: number,
        frame: (ms: number) => Keyframe,
    ) => {
        el.setAttribute("aria-hidden", "true");
        el.style.cssText += `;position:fixed;top:0;left:0;width:${wide}px;height:${wide}px;pointer-events:none;visibility:hidden`;
        behind.before(el);
        things.push(el);

        const flight = el.animate(
            Array.from({ length: FRAMES + 1 }, (_, n) => ({
                visibility: "visible",
                ...frame((ms * n) / FRAMES),
            })),
            { duration: ms, delay },
        );
        flights.push(flight);
        void flight.finished.then(
            () => el.remove(),
            () => {},
        );

        return flight;
    };

    const hasChests = kinds.some(({ thing }) => thing === "chest");

    const launch = (kind: Kind, i: number, nth: number): void => {
        const { thing, art, to, land } = kind;
        const { size, turns } = LOOK[thing];
        const [endX, endY] = middle(to);
        const [lean, out] = placeOf(kind, i, reach, hasChests);
        const far = reach + out;
        const [outX, outY] = [x + far * Math.sin(lean), y - far * Math.cos(lean)];
        const [bendX, bendY] = [outX + (endX - outX) * 0.25, Math.min(outY, y) - reach * 0.9];
        const waits = opens + hang + nth * next;
        const whole = waits + fly;
        const sway = thing === "coin" ? 3 : 0;

        const where = (ms: number): Point => {
            const open = settle(part(ms, 0, opens));
            const k = part(ms, waits, fly);
            const t = k ** 2 * (1.6 - 0.6 * k);
            const float = Math.sin((ms / 260 + i) * 2) * sway * open * (1 - k);
            const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];

            return [
                a * (x + (outX - x) * open) + b * bendX + c * endX,
                a * (y + (outY - y) * open) + b * bendY + c * endY + float,
            ];
        };

        const copy = document.createElement("span");
        copy.append(art.cloneNode(true));
        const flight = send(copy, size, whole, 0, (ms) => {
            const [atX, atY] = where(ms);
            const open = part(ms, 0, opens);
            const k = part(ms, waits, fly);
            const scale = (0.3 + 0.7 * settle(open) + 0.22 * Math.sin(Math.PI * open)) * (1 - 0.5 * k ** 2);
            // Never quite from the side.
            const across = Math.max(0.2, Math.abs(Math.cos(2 * Math.PI * turns * smooth(k))));

            return {
                transform: `translate(${atX - size / 2}px, ${atY - size / 2}px) scale(${scale * across}, ${scale})`,
            };
        });
        void flight.finished.then(
            () => land(i + 1),
            () => {},
        );

        for (const [late, wide] of TAIL) {
            const dot = document.createElement("i");
            dot.style.cssText = "border-radius:50%;background:var(--gold)";
            send(dot, wide, fly, waits + late, (ms) => {
                const [atX, atY] = where(waits + ms);
                const k = ms / fly;

                return {
                    transform: `translate(${atX - wide / 2}px, ${atY - wide / 2}px) scale(${1 - 0.5 * k})`,
                    opacity: 0.65 * Math.min(1, k * 5) * (1 - part(k, 0.8, 0.2)),
                };
            });
        }
    };

    let nth = 0;

    for (const kind of kinds) {
        for (let i = 0; i < kind.many; i++) {
            launch(kind, i, nth++);
        }
    }

    return () => {
        for (const flight of flights) {
            flight.cancel();
        }

        for (const el of things) {
            el.remove();
        }
    };
}

/** How long so many of them keep landing, in ms. */
export const landing = (many: number, pace: Pace): number => (many - 1) * PACES[pace].next;

/** Lets something shrink and swell once, as it takes something in or gives it away. */
export function gulp(el: Element, most: number, ms: number): void {
    if (!isCalm()) {
        el.animate(
            [
                { transform: "none", easing: "ease-out" },
                { transform: `scale(${most})`, offset: 0.35, easing: "ease-in-out" },
                { transform: "none" },
            ],
            { duration: ms },
        );
    }
}
