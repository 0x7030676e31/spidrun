/** The keypad the paths are drawn on, in units: keys of 72 by 68, 82 apart, three to a row with 0 below 8. */
export const PAD = { width: 236, height: 314, key: 72, keyHeight: 68, pitch: 82, dot: 20 } as const;

/** Where the keys are, in the same units. */
export interface Pad {
    width: number;
    height: number;
    /** From the middle of one key to the middle of the next, sideways. */
    pitch: number;
    /** The digits from the top left. */
    order: string;
    zero: "left" | "middle" | "right" | "wide";
}

export const ORDERS = { phone: "123456789", calculator: "789456123" } as const;

const PLAIN: Pad = {
    width: PAD.width,
    height: PAD.height,
    pitch: PAD.pitch,
    order: ORDERS.phone,
    zero: "middle",
};
const ZERO = { left: 0, middle: 1, right: 2, wide: 1 } as const;

export interface Point {
    x: number;
    y: number;
}

/** A key on the way. A digit asked for several times in a row is one stop. */
export interface Stop extends Point {
    digit: string;
    /** Index in the group of the first press. */
    from: number;
    times: number;
}

export const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

export function keyCenter(digit: string, pad = PLAIN): Point {
    const at = digit === "0" ? 9 + ZERO[pad.zero] : pad.order.indexOf(digit);

    return {
        x: pad.width / 2 + ((at % 3) - 1) * pad.pitch,
        y: PAD.keyHeight / 2 + Math.floor(at / 3) * PAD.pitch,
    };
}

export function stopsOf(digits: string, pad = PLAIN): Stop[] {
    const stops: Stop[] = [];

    [...digits].forEach((digit, from) => {
        const last = stops.at(-1);

        if (last?.digit === digit) {
            last.times++;
        } else {
            stops.push({ digit, from, times: 1, ...keyCenter(digit, pad) });
        }
    });

    return stops;
}

/** A straight move from `a` to `b` would run over another key's digit. */
function crossesKey(a: Stop, b: Stop, pad: Pad): boolean {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);

    return KEYS.some((digit) => {
        if (digit === a.digit || digit === b.digit) {
            return false;
        }

        const key = keyCenter(digit, pad);
        const x = key.x - a.x;
        const y = key.y - a.y;
        const along = (x * dx + y * dy) / length;

        return along > 0 && along < length && Math.abs(x * dy - y * dx) / length < PAD.key * 0.2;
    });
}

/** SVG path data for each move. Repeats of a move bend into lanes of their own, and a move past a key goes round it. */
export function movesOf(stops: readonly Stop[], pad = PLAIN): string[] {
    const used = new Map<string, number>();

    return stops.slice(1).map((b, i) => {
        const a = stops[i] as Stop;
        const pair = [a.digit, b.digit].sort().join("");
        const n = used.get(pair) ?? 0;
        used.set(pair, n + 1);

        const side = n % 2 === 0 ? 1 : -1;
        const lane = crossesKey(a, b, pad)
            ? side * (1 + 0.6 * Math.floor(n / 2))
            : -side * Math.ceil(n / 2) * 0.6;
        // Both directions of a pair count their lanes from the same side.
        const bend = lane * (a.digit > b.digit ? -1 : 1) * PAD.key * 0.75;
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const x = (a.x + b.x) / 2 - ((b.y - a.y) / length) * bend;
        const y = (a.y + b.y) / 2 + ((b.x - a.x) / length) * bend;

        return `M${a.x} ${a.y}Q${x.toFixed(1)} ${y.toFixed(1)} ${b.x} ${b.y}`;
    });
}
