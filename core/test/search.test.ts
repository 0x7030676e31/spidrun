import { expect, test } from "vitest";

import { findDigits, findTyped } from "../src";

const PI = "14159265358979323846264338327950288419716939937510";

test("finds every place, overlapping ones too, counted from the first digit after the point", () => {
    expect(findDigits(PI, "14")).toEqual([1]);
    expect(findDigits(PI, "793")).toEqual([13]);
    expect(findDigits("11111", "111")).toEqual([1, 2, 3]);
    expect(findDigits(PI, "0000")).toEqual([]);
    expect(findDigits(PI, "")).toEqual([]);
});

test("reads what was typed or pasted: spaces and line ends mean nothing", () => {
    expect(findTyped(PI, " 26 53\n5 ")).toEqual({ digits: "26535", positions: [6] });
    expect(findTyped(PI, "  ")).toEqual({ digits: "", positions: [] });
});

test("a 3 with a point is the start of pi, so only that place counts", () => {
    expect(findTyped(PI, "3.14")).toEqual({ digits: "14", positions: [1] });
    expect(findTyped(PI, "3. 1 4 1")).toEqual({ digits: "141", positions: [1] });
    expect(findTyped(PI, "3,14")).toEqual({ digits: "14", positions: [1] });
    expect(findTyped(PI, "3.79")).toEqual({ digits: "79", positions: [] });
    expect(findTyped(PI, "3.")).toEqual({ digits: "", positions: [] });
});

test("a date can be typed the way it is written", () => {
    expect(findTyped(PI, "26-5/3").positions).toEqual([6]);
    expect(findTyped(PI, "26.5.3").positions).toEqual([6]);
});
