import { isCalm } from "../../lib/motion";
import { between } from "../../lib/random";
import { part, settle, smooth } from "../../lib/timeline";

type Thing = "coin" | "chest";

/**
 * How large it is in px, how long it takes to come out, how long it hangs there, how long it then flies and how soon the
 * next one follows, in ms, and how often it turns around on the way.
 */
const FLIGHT = {
    coin: { size: 28, out: 420, hang: 90, fly: 540, next: 75, turns: 1.5 },
    chest: { size: 60, out: 460, hang: 180, fly: 620, next: 260, turns: 0 },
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

interface Stream {
    thing: Thing;
    many: number;
    art: Element;
    from: Element;
    to: Element;
    /** They come out from behind this. */
    behind: Element;
    /** Called for each as it gets there. */
    land: (nth: number) => void;
}

/**
 * Copies of `art` burst out around `from`, hang there for a moment and swoop into `to` one after another, each with a
 * short tail. Returns what takes back those still on their way.
 */
export function stream({ thing, many, art, from, to, behind, land }: Stream): () => void {
    const { size, out, hang, fly, next, turns } = FLIGHT[thing];
    const [x, y] = middle(from);
    const [endX, endY] = middle(to);
    const reach = from.clientWidth / 2;
    const isChest = thing === "chest";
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

    for (let i = 0; i < many; i++) {
        // A fan over the upper half, the outer ones a little lower.
        const lean = many === 1 ? 0 : (i / (many - 1) - 0.5) * 1.25 * Math.PI + between(-0.12, 0.12);
        const far = reach * (isChest ? 1.15 : between(1.15, 1.6));
        const [outX, outY] = [x + far * Math.sin(lean), y - far * Math.cos(lean)];
        const [bendX, bendY] = [outX + (endX - outX) * 0.25, Math.min(outY, y) - reach * 0.9];
        const waits = out + hang + i * next;
        const whole = waits + fly;

        const where = (ms: number): Point => {
            const open = settle(part(ms, 0, out));
            const k = part(ms, waits, fly);
            const t = k ** 2 * (1.6 - 0.6 * k);
            const float = Math.sin((ms / 260 + i) * 2) * 3 * open * (1 - k);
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
            const open = part(ms, 0, out);
            const k = part(ms, waits, fly);
            const scale = (0.3 + 0.7 * settle(open) + 0.22 * Math.sin(Math.PI * open)) * (1 - 0.5 * k ** 2);
            // Never quite from the side.
            const across = Math.max(0.2, Math.abs(Math.cos(2 * Math.PI * turns * smooth(k))));
            const tilt = isChest ? 9 * Math.sin(ms / 70) * open * (1 - k) : 0;

            return {
                transform: `translate(${atX - size / 2}px, ${atY - size / 2}px) rotate(${tilt}deg) scale(${scale * across}, ${scale})`,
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

/** How long until the last of them is on its way, in ms. */
export const leaving = (thing: Thing, many: number): number =>
    FLIGHT[thing].out + FLIGHT[thing].hang + landing(thing, many);

/** How long they keep landing, in ms. */
export const landing = (thing: Thing, many: number): number => (many - 1) * FLIGHT[thing].next;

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
