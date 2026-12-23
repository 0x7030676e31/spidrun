import { PAD, type Point, type Stop, stopsOf } from "../src/lib/keypadPath";
import { isCalm } from "../src/lib/motion";

/** Milliseconds between keys while the path is shown once through. */
const BEAT = 420;
const DOT = PAD.dot;

interface Ring extends Point {
    at: number;
    ms: number;
    /** How far it grows past the dot. */
    far: number;
}

export interface Lead {
    /** Leads through `digits` from the start, first walking the whole way once if `walk`. */
    begin(digits: string, walk: boolean): void;
    /** Moves on to the digit at `place`. */
    to(place: number): void;
    hide(): void;
}

const between = (a: Point, b: Point, k: number): Point => ({
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
});

const line = (a: Point, b: Point, name: string, opacity: number): string =>
    opacity > 0.01
        ? `<path class="${name}" d="M${a.x} ${a.y}L${b.x} ${b.y}" opacity="${opacity.toFixed(3)}"/>`
        : "";

/**
 * Draws the way to the next key in `svg`: a dot on it, with a thin line on to the one after. The dot chases its target
 * instead of playing fixed steps, so fast typing never waits for it. `onKey` hears which digit the dot covers, if any.
 */
export function createLead(svg: SVGElement, onKey: (digit: string | null) => void): Lead {
    let stops: Stop[] = [];
    let length = 0;
    let place = 0;
    /** Where the dot is, counted in stops. */
    let at = 0;
    let walkFrom = 0;
    let born = 0;
    let then = 0;
    let frame = 0;
    let rings: Ring[] = [];

    const stopAt = (i: number): number =>
        i >= length ? stops.length - 1 : stops.findIndex((stop) => i < stop.from + stop.times);

    const paint = (now: number, resting: boolean): void => {
        const i = Math.max(0, Math.min(stops.length - 1, Math.floor(at + 0.001)));
        const k = Math.max(0, Math.min(1, at - i));
        const a = stops[i];
        const b = stops[i + 1];
        const c = stops[i + 2];
        const before = stops[i - 1];

        if (a === undefined) {
            return;
        }

        const done = place >= length;
        const age = isCalm() ? 1 : Math.min(1, Math.max(0, now - born) / 240);
        const grow = age * age * (3 - 2 * age);
        const head = b ? between(a, b, k) : a;
        const parts: string[] = [];

        if (before) {
            parts.push(line(before, a, "went", 0.75 * (1 - k) * (done ? 0.4 : 1)));
        }

        if (b) {
            parts.push(
                line(a, head, "went", k > 0 ? 0.75 : 0),
                line(head, between(head, b, grow), "ahead", 0.5),
            );
        }

        if (b && c) {
            parts.push(line(b, between(b, c, k), "ahead", 0.5 * k));
        }

        for (const ring of rings) {
            const t = Math.max(0, (now - ring.at) / ring.ms);
            const r = DOT + ring.far * (1 - (1 - t) ** 3);
            parts.push(
                `<circle class="ring" cx="${ring.x}" cy="${ring.y}" r="${r}" opacity="${(0.8 * (1 - t)).toFixed(3)}"/>`,
            );
        }

        if (!done) {
            // It stretches a little along the way.
            const turn = b ? (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI : 0;
            const pull = 0.22 * Math.sin(Math.PI * k);

            if (resting) {
                parts.push(`<circle class="wait" cx="${head.x}" cy="${head.y}" r="${DOT}"/>`);
            }

            parts.push(
                `<ellipse class="dot" rx="${DOT * grow * (1 + pull)}" ry="${DOT * grow * (1 - pull)}" transform="translate(${head.x} ${head.y}) rotate(${turn})"/>`,
            );
        }

        svg.innerHTML = parts.join("");

        const near = (stop: Stop | undefined): boolean =>
            stop !== undefined && Math.hypot(stop.x - head.x, stop.y - head.y) < DOT * 0.7;
        onKey(done ? null : ((near(a) ? a.digit : near(b) ? b?.digit : null) ?? null));
    };

    const moveTo = (next: number, now: number): void => {
        const from = stops[stopAt(next - 1)];

        if (next > place && from) {
            const last = next >= length;
            rings.push({ x: from.x, y: from.y, at: now, ms: last ? 460 : 300, far: last ? 54 : 23 });
        }

        place = next;
    };

    const step = (now: number): void => {
        // A frame can carry a time from just before it was asked for.
        const dt = Math.max(0, Math.min(50, now - then));
        then = now;

        if (walkFrom > 0) {
            const i = Math.max(0, Math.floor((now - walkFrom) / BEAT));

            if (i > length) {
                walkFrom = 0;
                place = 0;
                at = 0;
                born = now;
                rings = [];
            } else if (i !== place) {
                moveTo(i, now);
            }
        }

        const goal = stopAt(place);
        at += (goal - at) * (1 - Math.exp(-dt / (walkFrom > 0 ? 75 : 50)));

        if (Math.abs(goal - at) < 0.004) {
            at = goal;
        }

        rings = rings.filter((ring) => now - ring.at < ring.ms);

        const resting = at === goal && rings.length === 0 && walkFrom === 0 && now - born > 240;
        paint(now, resting);
        frame = resting ? 0 : requestAnimationFrame(step);
    };

    const wake = (): void => {
        if (isCalm()) {
            at = stopAt(place);
            paint(0, false);
        } else if (frame === 0) {
            then = performance.now();
            frame = requestAnimationFrame(step);
        }
    };

    return {
        begin(digits, walk) {
            stops = stopsOf(digits);
            length = digits.length;
            place = 0;
            at = 0;
            rings = [];
            born = performance.now();
            walkFrom = walk && !isCalm() ? born + 500 : 0;
            wake();
        },

        to(next) {
            if (walkFrom > 0) {
                walkFrom = 0;
                place = next - 1;
                at = stopAt(place);
                rings = [];
            }

            moveTo(next, performance.now());
            wake();
        },

        hide() {
            cancelAnimationFrame(frame);
            frame = 0;
            walkFrom = 0;
            stops = [];
            length = 0;
            svg.replaceChildren();
            onKey(null);
        },
    };
}
