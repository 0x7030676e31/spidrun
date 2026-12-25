import { isCalm } from "../../lib/motion";
import { between } from "../../lib/random";

type Thing = "coin" | "chest";

/** How large it is, how long it is on its way and how soon the next one follows, in px and ms. */
const FLIGHT = {
    coin: { size: 30, ms: 640, next: 62 },
    chest: { size: 60, ms: 900, next: 260 },
} as const;
const POINTS = 18;

const middle = (el: Element): [number, number] => {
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

/** Sends copies of `art` one after another along one curve. Returns what takes back those still on their way. */
export function stream({ thing, many, art, from, to, behind, land }: Stream): () => void {
    const { size, ms, next } = FLIGHT[thing];
    const [x, y] = middle(from);
    const [endX, endY] = middle(to);
    const isChest = thing === "chest";
    const under = isChest ? 0 : 12;

    const copies = Array.from({ length: many }, (_, i) => {
        const copy = document.createElement("span");
        const [bendX, bendY] = [
            endX + between(-under, under),
            y - (y - endY) * 0.42 + between(-under, under),
        ];

        copy.setAttribute("aria-hidden", "true");
        copy.style.cssText = `position:fixed;top:0;left:0;width:${size}px;height:${size}px;pointer-events:none;visibility:hidden`;
        copy.append(art.cloneNode(true));
        behind.before(copy);

        const going = copy.animate(
            Array.from({ length: POINTS + 1 }, (_, n): Keyframe => {
                const k = n / POINTS;
                // Gently off, and quicker and quicker from there.
                const t = isChest ? k * k * (2.2 - 1.2 * k) : k ** 1.7;
                const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
                const scale = isChest
                    ? 0.5 + 0.75 * Math.sin(Math.min(1, 1.6 * k) * (Math.PI / 2)) - 0.72 * k ** 3
                    : 1 - 0.16 * k;

                return {
                    transform: `translate(${a * x + b * bendX + c * endX - size / 2}px, ${a * y + b * bendY + c * endY - size / 2}px) scale(${scale})`,
                    visibility: "visible",
                };
            }),
            { duration: ms, delay: i * next },
        );

        going.onfinish = () => {
            copy.remove();
            land(i + 1);
        };

        return { copy, going };
    });

    return () => {
        for (const { copy, going } of copies) {
            going.cancel();
            copy.remove();
        }
    };
}

/** How long until the last of them has left, in ms. */
export const leaving = (thing: Thing, many: number): number => many * FLIGHT[thing].next;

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
