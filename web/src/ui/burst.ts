import { isCalm } from "../lib/motion";
import { between } from "../lib/random";
import styles from "./burst.module.scss";

const DIGITS = "314159265358";
const FRAMES = 30;
/** How much the air slows them down, and how fast they fall, in px and seconds. */
const AIR = 2.6;
const FALL = 430;
const LONG = 1400;
const EDGE = 12;

/** Digits thrown out of the middle of `el`, and words that rise out of it, if any. They live on after it is gone. */
export function burst(el: Element, words = "", color = "#ffc21a"): void {
    if (isCalm()) {
        return;
    }

    const { left, top, width, height } = el.getBoundingClientRect();
    const holder = document.createElement("div");
    holder.className = styles.burst ?? "";
    holder.setAttribute("aria-hidden", "true");
    holder.style.cssText = `left:${left + width / 2}px;top:${top + height / 2}px`;

    for (const [i, digit] of [...DIGITS].entries()) {
        const angle = ((i + between(0, 0.7)) / DIGITS.length) * 2 * Math.PI;
        const speed = between(190, 320);
        const life = between(1.05, 1.4);
        const spin = between(-35, 35);
        const spark = document.createElement("i");
        spark.textContent = digit;
        spark.style.color = i % 2 === 0 ? color : "var(--text)";
        holder.append(spark);
        spark.animate(
            Array.from({ length: FRAMES + 1 }, (_, frame) => {
                const k = frame / FRAMES;
                const t = k * life;
                const flown = (1 - Math.exp(-AIR * t)) / AIR;
                const x = speed * Math.cos(angle) * flown;
                const y = (speed * Math.sin(angle) - 150) * flown + (FALL * (t - flown)) / AIR;

                return {
                    transform: `translate(${x}px, ${y}px) rotate(${spin * k}deg) scale(${Math.min(1, 0.4 + k * 5)})`,
                    opacity: Math.min(1, (1 - k) * 2.4),
                };
            }),
            { duration: life * 1000, fill: "forwards", easing: "linear" },
        );
    }

    const label = document.createElement("b");
    label.textContent = words;
    holder.append(label);
    label.animate(
        [
            { transform: "translate(-50%, -30%) scale(0.6)", opacity: 0 },
            { transform: "translate(-50%, -150%) scale(1.06)", opacity: 1, offset: 0.2 },
            { transform: "translate(-50%, -165%)", opacity: 1, offset: 0.7 },
            { transform: "translate(-50%, -210%)", opacity: 0 },
        ],
        { duration: 1200, fill: "forwards", easing: "ease-out" },
    );
    (el.closest("dialog") ?? document.body).append(holder);

    // Long words beside the edge of the screen move in until all of them can be read.
    const half = label.offsetWidth / 2 + EDGE;
    const middle = left + width / 2;
    label.style.marginLeft = `${Math.max(half, Math.min(innerWidth - half, middle)) - middle}px`;
    setTimeout(() => holder.remove(), LONG);
}
