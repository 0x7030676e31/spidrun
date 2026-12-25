import { EASE_OUT, isCalm } from "../../lib/motion";
import type { Card } from "./card";
import { heightOf, nameRoom, PARTS, type Painter, type Part, placesOf, STRIP, saysOf, strip } from "./paint";
import styles from "./ShareSheet.module.scss";

/** How far a line slides when it comes or goes, in percent of its height. The name is at the top, so it goes up. */
const AWAY: Record<Part, number> = { name: -60, line: 60, facts: 60, address: 60 };

interface Shown {
    element: HTMLDivElement;
    isTall: boolean;
    /** What the ground was drawn from: its colors, and the room its digits leave for the name. */
    look: string;
    beside: number;
    says: Partial<Record<Part, string>>;
}

/** What else only a new drawing can change. */
const lookOf = ({ ink, ground, bigInk, behind }: Card): string => [ink, ground, bigInk, behind?.file].join();

/**
 * The picture on show, brought up to what is chosen one change at a time, so quick taps end at the last one. A line that
 * comes slides in, one with other words turns over, a color runs out from the middle and the other shape comes from its side.
 */
export function cardView(host: HTMLElement, painter: Painter) {
    const grounds = new Map<string, Promise<HTMLCanvasElement>>();
    let shown: Shown | null = null;
    let beside = 0;
    let work: Promise<void> = Promise.resolve();
    let isGone = false;

    /** Each is drawn once while the sheet is open and the name keeps its length. */
    const groundFor = (card: Card, isTall: boolean): Promise<HTMLCanvasElement> => {
        // Those for a name of another length won't be needed again.
        if (beside !== nameRoom(card)) {
            beside = nameRoom(card);
            grounds.clear();
        }

        const key = `${isTall} ${lookOf(card)}`;
        const ground = grounds.get(key) ?? painter.back(card, isTall);
        grounds.set(key, ground);

        return ground;
    };

    const stripFor = (card: Card, part: Part, isTall: boolean): HTMLCanvasElement => {
        const canvas = strip(card, part);
        const top = placesOf(card, isTall).parts[part] - STRIP / 2;
        canvas.dataset.part = part;
        canvas.style.top = `${(100 * top) / heightOf(isTall)}%`;

        return canvas;
    };

    const setLines = ({ element, isTall, says }: Shown, card: Card, isTyping: boolean): void => {
        for (const part of PARTS) {
            const text = saysOf(card, part);
            const before = says[part] ?? "";

            if (text === before) {
                continue;
            }

            says[part] = text;
            const old = element.querySelector<HTMLElement>(`[data-part="${part}"]:not([data-going])`);
            const isOther = before !== "" && text !== "";
            // Letters appear as they are typed.
            const isStill = isCalm() || (isTyping && isOther);

            if (old && isStill) {
                old.remove();
            } else if (old) {
                old.dataset.going = "";
                void old
                    .animate(
                        { opacity: 0, transform: `translateY(${isOther ? -45 : AWAY[part]}%)` },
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
                        { opacity: 0, transform: `translateY(${isOther ? 45 : AWAY[part]}%)` },
                        { opacity: 1, transform: "none" },
                    ],
                    { duration: 280, delay: isOther ? 90 : 0, fill: "backwards", easing: EASE_OUT },
                );
            }
        }
    };

    const recolor = async (now: Shown, card: Card): Promise<void> => {
        const next = await groundFor(card, now.isTall);
        const old = [...now.element.querySelectorAll<HTMLElement>("[data-ground]")].filter(
            (one) => one !== next,
        );
        const isRecolored = now.look !== lookOf(card);
        now.look = lookOf(card);
        now.beside = nameRoom(card);
        next.dataset.ground = "";
        old.at(-1)?.after(next);

        if (!isCalm() && !isRecolored) {
            await next.animate({ opacity: [0, 1] }, { duration: 240, easing: EASE_OUT }).finished;
        } else if (!isCalm()) {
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
        const ground = await groundFor(card, isTall);
        const element = document.createElement("div");
        const says: Shown["says"] = {};
        ground.dataset.ground = "";
        element.className = styles.card ?? "";
        element.toggleAttribute("data-tall", isTall);
        element.append(ground);

        for (const part of PARTS) {
            const text = saysOf(card, part);

            if (text !== "") {
                says[part] = text;
                element.append(stripFor(card, part, isTall));
            }
        }

        host.append(element);
        shown = { element, isTall, look: lookOf(card), beside: nameRoom(card), says };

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
            } else if (shown.look !== lookOf(card) || shown.beside !== nameRoom(card)) {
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
        /** Draws what the next tap may ask for. */
        prepare: (card: Card, isTall: boolean): Promise<unknown> => groundFor(card, isTall),
        stop: (): void => {
            isGone = true;
        },
    };
}
