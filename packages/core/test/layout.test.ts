import { describe, expect, test } from "vitest";

import { newChunkDoc } from "../src/chunks/chunks";
import {
    formatChunkLayout,
    LayoutError,
    parseChunkLayout,
    sectionsOf,
    updateBreaksSetting,
} from "../src/chunks/layout";
import { pi } from "./helpers";

const CHUNK_1 = pi.slice(1, 100);

describe("parseChunkLayout", () => {
    test("spaces start a new group, newlines start a new section", () => {
        const text = `${CHUNK_1.slice(0, 10)} ${CHUNK_1.slice(10, 16)} ${CHUNK_1.slice(16, 30)}\n${CHUNK_1.slice(30)}`;

        expect(parseChunkLayout(text, CHUNK_1)).toEqual({ breaks: [10, 16, 30], sections: [30] });
    });

    test("repeated whitespace, tabs, CRLF and surrounding whitespace are tolerated", () => {
        const text = `\n  ${CHUNK_1.slice(0, 10)}  \t${CHUNK_1.slice(10, 50)} \r\n\n ${CHUNK_1.slice(50)}\n`;

        expect(parseChunkLayout(text, CHUNK_1)).toEqual({ breaks: [10, 50], sections: [50] });
    });

    test("no whitespace gives a single group", () => {
        expect(parseChunkLayout(CHUNK_1, CHUNK_1)).toEqual({ breaks: [], sections: [] });
    });

    test("changed, missing or extra digits are rejected", () => {
        const changed = `${CHUNK_1.slice(0, 99)}${(Number(CHUNK_1[99]) + 1) % 10}`;

        expect(() => parseChunkLayout(changed, CHUNK_1)).toThrow(LayoutError);
        expect(() => parseChunkLayout(CHUNK_1.slice(0, 99), CHUNK_1)).toThrow(LayoutError);
        expect(() => parseChunkLayout(`${CHUNK_1}1`, CHUNK_1)).toThrow(LayoutError);
    });

    test("characters other than digits and whitespace are rejected", () => {
        expect(() => parseChunkLayout(`${CHUNK_1.slice(0, 10)}|${CHUNK_1.slice(10)}`, CHUNK_1)).toThrow(
            LayoutError,
        );
    });
});

describe("formatChunkLayout", () => {
    test("round-trips with parseChunkLayout", () => {
        const layout = { breaks: [10, 16, 30, 64], sections: [30] };
        const text = formatChunkLayout(CHUNK_1, layout);

        expect(text.split("\n")).toHaveLength(2);
        expect(parseChunkLayout(text, CHUNK_1)).toEqual(layout);
    });
});

describe("sectionsOf", () => {
    test("section ranges inside chunk 2", () => {
        expect(sectionsOf(2, { breaks: [10, 30, 60], sections: [30, 60] })).toEqual([
            { from: 101, to: 130 },
            { from: 131, to: 160 },
            { from: 161, to: 200 },
        ]);
    });
});

describe("updateBreaksSetting", () => {
    test("a new layout stamps changedAt", () => {
        expect(updateBreaksSetting(undefined, { breaks: [50], sections: [] }, 1000)).toEqual({
            breaks: [50],
            sections: [],
            changedAt: 1000,
        });
    });

    test("changing only sections keeps changedAt, so mastery is not reset", () => {
        const before = { breaks: [10, 50], sections: [], changedAt: 1000 };

        expect(updateBreaksSetting(before, { breaks: [10, 50], sections: [50] }, 2000).changedAt).toBe(1000);
    });

    test("changing groups moves changedAt", () => {
        const before = { breaks: [10, 50], sections: [], changedAt: 1000 };

        expect(updateBreaksSetting(before, { breaks: [10, 60], sections: [] }, 2000).changedAt).toBe(2000);
    });

    test("the default layout matches newChunkDoc's groups", () => {
        expect(newChunkDoc().groups).toHaveLength(10);
    });
});
