import { smooth } from "../../lib/timeline";
import styles from "./Boosters.module.scss";

const SIZE = 120;
const HIGH = "translateY(-34px)";

/** The ×2 that comes out of a flask. */
export interface Twice {
    /** Ends inside `el`, and is gone then. */
    flyTo(el: Element): Promise<void>;
    remove(): void;
}

/** Lets a ×2 rise out of `flask`. It is in front of everything, so the sheet can close behind it. */
export async function twiceFrom(flask: Element, color: string): Promise<Twice> {
    const box = flask.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const two = document.createElement("b");
    two.className = styles.twice ?? "";
    two.textContent = "×2";
    two.setAttribute("aria-hidden", "true");
    two.popover = "manual";
    two.style.cssText = `left:${x - SIZE / 2}px;top:${y - SIZE / 2}px;--color:${color}`;
    document.body.append(two);
    two.showPopover?.();
    await two.animate(
        [
            { transform: "translateY(-20px) scale(0.1)", opacity: 0 },
            { transform: "translateY(-40px) scale(1.18)", opacity: 1, offset: 0.55 },
            { transform: "translateY(-33px) scale(0.96)", offset: 0.8 },
            { transform: HIGH },
        ],
        { duration: 460, easing: "ease-out", fill: "forwards" },
    ).finished;

    return {
        async flyTo(el) {
            const to = el.getBoundingClientRect();
            const dx = to.left + to.width / 2 - x;
            const dy = to.top + to.height / 2 - y;
            await two.animate(
                Array.from({ length: 13 }, (_, i) => {
                    const k = i / 12;
                    const e = smooth(k);

                    return {
                        transform: `translate(${dx * e - 46 * Math.sin(Math.PI * k)}px, ${-34 * (1 - e) + dy * e}px) scale(${1 - 0.72 * e})`,
                    };
                }),
                { duration: 520, easing: "linear", fill: "forwards" },
            ).finished;
            two.remove();
        },
        remove: () => two.remove(),
    };
}
