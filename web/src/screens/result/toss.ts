import { isCalm } from "../../lib/motion";
import { between } from "../../lib/random";

/** From leaving the gem to getting there, in ms, and from one thing to the next. */
export const FLIGHT = { coin: 860, chest: 1500, next: 45 } as const;

const middle = (el: Element): [number, number] => {
    const { left, top, width, height } = el.getBoundingClientRect();

    return [left + width / 2, top + height / 2];
};

/** Throws `many` copies of `art` out of `from`, and they gather in `to`. `land` is called for each as it gets there. */
export function toss(
    thing: "coin" | "chest",
    art: Element,
    from: Element,
    to: Element,
    many: number,
    land: (nth: number) => void,
): void {
    const holder = from.closest("main");

    if (isCalm() || !holder) {
        for (let nth = 1; nth <= many; nth++) {
            land(nth);
        }

        return;
    }

    const [x, y] = middle(from);
    const [endX, endY] = middle(to);
    const foot = from.getBoundingClientRect().bottom + 12;
    const size = thing === "coin" ? 30 : 84;

    for (let i = 0; i < many; i++) {
        const copy = document.createElement("span");
        const at = (px: number, py: number, scale: number): string =>
            `translate(${px - size / 2}px, ${py - size / 2}px) scale(${scale})`;
        // A chest comes to the front and is looked at. Coins go in all directions.
        const angle = ((i + between(0, 0.8)) / many) * 2 * Math.PI;
        const far = between(80, 125);
        const out: [number, number] =
            thing === "chest" ? [x, foot] : [x + far * Math.cos(angle), y + far * Math.sin(angle)];

        copy.setAttribute("aria-hidden", "true");
        copy.style.cssText = `position:fixed;top:0;left:0;width:${size}px;height:${size}px;pointer-events:none;opacity:0`;
        copy.append(art.cloneNode(true));
        holder.append(copy);

        const going = copy.animate(
            [
                { transform: at(x, y, 0.3), opacity: 0, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
                { opacity: 1, offset: 0.12 },
                {
                    transform: at(...out, thing === "chest" ? 1.25 : 1),
                    opacity: 1,
                    offset: 0.42,
                    easing: "cubic-bezier(0.6, 0, 0.7, 0.3)",
                },
                { transform: at(endX, endY, thing === "chest" ? 0.35 : 0.8), opacity: 1 },
            ],
            { duration: FLIGHT[thing], delay: i * FLIGHT.next },
        );

        going.onfinish = () => {
            copy.remove();
            land(i + 1);
        };
    }
}
