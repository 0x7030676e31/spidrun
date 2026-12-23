import { MEDALS, type MedalId } from "@spidrun/core";

import { isCalm } from "../../lib/motion";
import { between } from "../../lib/random";
import styles from "./Node.module.scss";

/** How light leaves the rim of a chunk with a medal. */
interface Drift {
    ms: number;
    /** How far it rises, in px. Below zero it sinks, at zero it stays and twinkles. */
    up: number;
    /** Where on the rim it starts, as angles; the whole rim when left out. */
    arc?: readonly [from: number, to: number];
    sway?: number;
    /** Its size at the end. */
    grow?: number;
    isDigit?: boolean;
}

const UPPER = [1.05 * Math.PI, 1.95 * Math.PI] as const;
const LOWER = [0.1 * Math.PI, 0.9 * Math.PI] as const;
const DRIFTS: Partial<Record<MedalId, Drift>> = {
    gold: { ms: 2200, up: 26, arc: UPPER },
    emerald: { ms: 2800, up: 24, arc: UPPER, sway: 7 },
    diamond: { ms: 1100, up: 0 },
    amethyst: { ms: 2400, up: -26, arc: LOWER },
    ruby: { ms: 1300, up: 38, arc: UPPER },
    sapphire: { ms: 2600, up: 22, arc: UPPER, grow: 1.7 },
    crown: { ms: 2600, up: 34, arc: UPPER, isDigit: true },
};
const DIGITS = "3141592653589793";
const STEPS = 5;
/** Between one speck and the next, in ms. */
const PAUSE = [200, 800] as const;

function release(face: HTMLElement, medal: MedalId, drift: Drift): void {
    const { ms, up, arc = [0, 2 * Math.PI], sway = 0, grow = 0.6 } = drift;
    const angle = between(...arc);
    const size = between(0.65, 1.15);
    const away = 9 * Math.cos(angle) + (up === 0 ? 0 : between(-4, 4));
    const speck = document.createElement("i");
    const at = (k: number, scale: number): Keyframe => ({
        transform: `translate(calc(-50% + ${(away * k + sway * Math.sin(7 * k)).toFixed(1)}px), calc(-50% - ${(up * k).toFixed(1)}px)) scale(${(size * scale).toFixed(2)})`,
    });

    speck.className = styles.speck ?? "";
    speck.dataset.of = medal;
    speck.textContent = drift.isDigit ? (DIGITS[Math.floor(between(0, DIGITS.length))] ?? "") : "";
    speck.style.left = `${35 + 37 * Math.cos(angle)}px`;
    speck.style.top = `${(up < 0 ? 34 : 29) + 29 * Math.sin(angle)}px`;
    face.append(speck);

    const steps = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
    speck.animate(
        up === 0
            ? [at(0, 0), at(0, 1.3), at(0, 0)]
            : steps.map((k) => at(1 - (1 - k) ** 1.8, 1 + (grow - 1) * k)),
        { duration: ms, easing: up === 0 ? "ease-in-out" : "linear" },
    );
    speck.animate(
        [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0.8, offset: 0.55 }, { opacity: 0 }],
        { duration: ms, fill: "forwards" },
    ).onfinish = () => speck.remove();
}

/** Lets a speck go now and then from one of the bright chunks that `scroll` shows. Returns how to stop it. */
export function startSpecks(scroll: HTMLElement): () => void {
    let timer = 0;

    const next = (): void => {
        const { top, bottom } = scroll.getBoundingClientRect();
        const faces =
            document.hidden || isCalm()
                ? []
                : [...scroll.querySelectorAll<HTMLElement>("[data-bright]")].filter((face) => {
                      const box = face.getBoundingClientRect();

                      return box.bottom > top && box.top < bottom;
                  });
        const face = faces[Math.floor(between(0, faces.length))];
        const medal = MEDALS.find(({ id }) => id === face?.dataset.medal)?.id;
        const drift = medal && DRIFTS[medal];

        if (face && medal && drift) {
            release(face, medal, drift);
        }

        timer = window.setTimeout(next, between(...PAUSE));
    };

    next();

    return () => clearTimeout(timer);
}
