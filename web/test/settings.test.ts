import { describe, expect, test } from "vitest";

import { keyCenter, ORDERS, PAD, type Pad } from "../src/lib/keypadPath";
import { FIRST_PAD, readPad } from "../src/lib/settings";

describe("the keypad's look", () => {
    test("keeps what it can read and drops the rest", () => {
        expect(readPad({ order: "calculator", size: "xl", zero: "wide" })).toEqual({
            ...FIRST_PAD,
            order: "calculator",
            zero: "wide",
        });
        expect(readPad(null)).toEqual(FIRST_PAD);
        expect(readPad("l")).toEqual(FIRST_PAD);
    });

    test("paths go where the keys are", () => {
        const pad: Pad = {
            width: 380,
            height: PAD.height,
            pitch: 130,
            order: ORDERS.calculator,
            zero: "left",
        };

        expect(keyCenter("7", pad)).toEqual({ x: 60, y: 34 });
        expect(keyCenter("3", pad)).toEqual({ x: 320, y: 34 + 2 * PAD.pitch });
        expect(keyCenter("0", pad).x).toBe(60);
        expect(keyCenter("0", { ...pad, zero: "wide" }).x).toBe(190);
        expect(keyCenter("0")).toEqual({ x: 118, y: 34 + 3 * PAD.pitch });
    });
});
