import { EASE_OUT, isCalm } from "../../lib/motion";
import type { Card } from "./card";
import {
    heightOf,
    inkOf,
    isAtSide,
    lookOf,
    PARTS,
    type Painter,
    type Part,
    placesOf,
    STRIP,
    saysOf,
    strip,
} from "./paint";
import styles from "./ShareSheet.module.scss";

/** How far a line slides when it comes or goes, in percent of its height. */
const AWAY = 60;

const twoFrames = (): Promise<unknown> =>
    new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

interface Shown {
    element: HTMLDivElement;
    isTall: boolean;
    /** The colors its ground was drawn in. */
    look: string;
    /** The color of its lines. */
    ink: string;
    says: Partial<Record<Part, string>>;
}

/** What a line says and where. It is empty without the line. */
function lineOf(card: Card, part: Part): string {
    const text = saysOf(card, part);

    return text && isAtSide(card, part) ? `${text} at the side` : text;
}

/**
 * The picture on show, brought up to what is chosen one change at a time, so quick taps end at the last one. A line that
 * comes slides in, one with other words turns over, a color runs out from the middle and the other shape comes from its side.
 */
export function cardView(host: HTMLElement, painter: Painter) {
    let shown: Shown | null = null;
    let work: Promise<void> = Promise.resolve();
    let isGone = false;

    const stripFor = (card: Card, part: Part, isTall: boolean): HTMLCanvasElement => {
        const canvas = strip(card, part, isTall);
        const top = placesOf(card, isTall).parts[part] - STRIP / 2;
        canvas.dataset.part = part;
        canvas.style.top = `${(100 * top) / heightOf(isTall)}%`;

        return canvas;
    };

    const setLines = (now: Shown, card: Card, isTyping: boolean): void => {
        const { element, isTall, says } = now;
        const isRecolored = now.ink !== inkOf(card);
        now.ink = inkOf(card);

        for (const part of PARTS) {
            const text = lineOf(card, part);
            const before = says[part] ?? "";

            if (text === before && !(isRecolored && text)) {
                continue;
            }

            says[part] = text;
            const old = element.querySelector<HTMLElement>(`[data-part="${part}"]:not([data-going])`);
            const isOther = before !== "" && text !== "";
            // The same words in another color only fade over.
            const by = text === before ? 0 : isOther ? 45 : AWAY;
            // Letters appear as they are typed.
            const isStill = isCalm() || (isTyping && isOther);

            if (old && isStill) {
                old.remove();
            } else if (old) {
                old.dataset.going = "";
                void old
                    .animate(
                        { opacity: 0, transform: `translateY(${isOther ? -by : by}%)` },
                        { duration: isOther ? 130 : 180, easing: "ease-in", fill: "forwards" },
                    )
                    .finished.then(() => old.remove());
            }

            if (text === "") {
                continue;
            }

            const next = stripFor(card, part, isTall);
            element.append(next);

            if (!isStill) {
                next.animate(
                    [
                        { opacity: 0, transform: `translateY(${by}%)` },
                        { opacity: 1, transform: "none" },
                    ],
                    { duration: 280, delay: isOther ? 90 : 0, fill: "backwards", easing: EASE_OUT },
                );
            }
        }
    };

    const recolor = async (now: Shown, card: Card): Promise<void> => {
        const next = await painter.back(card, now.isTall);
        const old = [...now.element.querySelectorAll<HTMLElement>("[data-ground]")].filter(
            (one) => one !== next,
        );
        now.look = lookOf(card);
        next.dataset.ground = "";
        old.at(-1)?.after(next);

        if (!isCalm()) {
            // Its first frame is the costly one, so it passes before anything moves.
            next.style.clipPath = "circle(0)";
            await twoFrames();
            next.style.clipPath = "";
            const y = (100 * placesOf(card, now.isTall).middle) / heightOf(now.isTall);
            await next.animate(
                {
                    clipPath: [
                        `circle(${now.isTall ? 14 : 17}% at 50% ${y}%)`,
                        `circle(${now.isTall ? 95 : 85}% at 50% ${y}%)`,
                    ],
                },
                { duration: 340, easing: "cubic-bezier(0.3, 0.5, 0.4, 1)" },
            ).finished;
        }

        for (const one of old) {
            one.remove();
        }
    };

    const reshape = async (card: Card, isTall: boolean): Promise<void> => {
        const old = shown;

        // The sheet is on its way up by then.
        if (!old) {
            await twoFrames();
        }

        const ground = await painter.back(card, isTall);
        const element = document.createElement("div");
        const says: Shown["says"] = {};
        ground.dataset.ground = "";
        element.className = styles.card ?? "";
        element.toggleAttribute("data-tall", isTall);
        element.append(ground);

        for (const part of PARTS) {
            const text = lineOf(card, part);

            if (text !== "") {
                says[part] = text;
                element.append(stripFor(card, part, isTall));
            }
        }

        host.append(element);
        shown = { element, isTall, look: lookOf(card), ink: inkOf(card), says };

        if (isCalm()) {
            old?.element.remove();
        } else if (!old) {
            element.animate(
                [
                    { opacity: 0, transform: "scale(0.94)" },
                    { opacity: 1, transform: "none" },
                ],
                { duration: 220, easing: EASE_OUT },
            );
        } else {
            // The two stand side by side, like the buttons that pick them, and move over together.
            const far = (host.clientWidth + 60) * (isTall ? 1 : -1);
            const timing = { duration: 360, easing: EASE_OUT, fill: "both" } as const;
            const going = old.element.animate({ transform: ["none", `translateX(${-far}px)`] }, timing);
            const coming = element.animate({ transform: [`translateX(${far}px)`, "none"] }, timing);
            await Promise.all([going.finished, coming.finished]);
            coming.cancel();
            old.element.remove();
        }
    };

    const show = (card: Card, isTall: boolean, isTyping: boolean): Promise<void> => {
        work = work.then(async () => {
            if (isGone) {
                return;
            }

            if (shown?.isTall !== isTall) {
                await reshape(card, isTall);
            } else if (shown.look !== lookOf(card)) {
                setLines(shown, card, isTyping);
                await recolor(shown, card);
            } else {
                setLines(shown, card, isTyping);
            }
        });

        return work;
    };

    return {
        show,
        stop: (): void => {
            isGone = true;
        },
    };
}
