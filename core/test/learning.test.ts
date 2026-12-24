import { describe, expect, test } from "vitest";

import {
    changePlan,
    chunkSpan,
    createPiDigits,
    DEFAULT_PLAN,
    digitsLearned,
    type Learning,
    nextUp,
    type Plan,
    planFor,
    planText,
    readPlan,
    sectionShare,
    sectionsOf,
    stagesOf,
} from "../src";

const DIGITS = Array.from({ length: 300 }, (_, i) => (i * 7) % 10).join("");
const pi = createPiDigits(DIGITS);
const learning = (over: Partial<Learning> = {}): Learning => ({
    learned: 0,
    checkpoints: 0,
    clean: [],
    furthest: 0,
    ...over,
});

describe("groups", () => {
    test("a chunk starts as four sections of five groups of five", () => {
        const sections = sectionsOf(DEFAULT_PLAN, 2);

        expect(sections).toHaveLength(4);
        expect(sections[0]).toEqual([
            [101, 105],
            [106, 110],
            [111, 115],
            [116, 120],
            [121, 125],
        ]);
        expect(sections[3]?.at(-1)).toEqual([196, 200]);
        expect(chunkSpan(2)).toEqual([101, 200]);
    });

    test("the text reads back as the same groups", () => {
        const plan: Plan = [[50], [7, 8], [3, 2, 30]];

        expect(readPlan(planText(plan, 3, pi), 3, pi)).toEqual({ plan });
        expect(readPlan(`\n  ${planText(plan, 3, pi).replaceAll(" ", "   ")}\n\n`, 3, pi)).toEqual({ plan });
    });

    test.each([
        [
            "a letter",
            (text: string) => `${text.slice(0, 3)}x${text.slice(3)}`,
            { at: 3, problem: "character" },
        ],
        [
            "a missing digit at the end",
            (text: string) => text.slice(0, -1),
            { problem: "missing", digits: 1 },
        ],
        ["a digit too many", (text: string) => `${text}5`, { problem: "extra" }],
        [
            "a changed digit",
            (text: string) => `9${text.slice(1)}`,
            { at: 0, problem: "digit", position: 1, expected: 0 },
        ],
    ])("%s is refused with its place", (_, change, expected) => {
        expect(readPlan(change(planText(DEFAULT_PLAN, 1, pi)), 1, pi)).toMatchObject(expected);
    });

    test("a new chunk takes the groups of the one before", () => {
        const plan: Plan = [[50, 50]];

        expect(planFor({}, 4)).toEqual(DEFAULT_PLAN);
        expect(planFor({ 2: plan }, 4)).toEqual(plan);
        expect(planFor({ 2: plan }, 1)).toEqual(DEFAULT_PLAN);
    });

    test("changing a learned chunk doesn't change the ones after it", () => {
        const plans = changePlan({}, 2, [[100]], 3);

        expect(planFor(plans, 2)).toEqual([[100]]);
        expect(planFor(plans, 3)).toEqual(DEFAULT_PLAN);
        expect(planFor(plans, 9)).toEqual(DEFAULT_PLAN);
    });

    test("changing the chunk being learned does", () => {
        expect(planFor(changePlan({}, 4, [[100]], 3), 5)).toEqual([[100]]);
    });
});

describe("stages", () => {
    const section = [
        [1, 5],
        [6, 10],
        [11, 15],
    ] as const;

    test("each group, then everything up to it", () => {
        expect(stagesOf(section)).toEqual([
            [1, 5],
            [6, 10],
            [1, 10],
            [11, 15],
            [1, 15],
        ]);
        expect(stagesOf([[1, 25]])).toEqual([[1, 25]]);
    });

    test("a longer clean stretch covers every stage inside it, once", () => {
        expect(sectionShare(section, [])).toBe(0);
        expect(sectionShare(section, [[1, 5]])).toBeCloseTo(1 / 5);
        expect(sectionShare(section, [[1, 10]])).toBeCloseTo(3 / 5);
        expect(
            sectionShare(section, [
                [1, 10],
                [1, 10],
                [2, 12],
            ]),
        ).toBeCloseTo(3 / 5);
        expect(sectionShare(section, [[1, 40]])).toBe(1);
    });

    test("two stretches side by side are not one recall", () => {
        expect(
            sectionShare(section, [
                [1, 8],
                [9, 15],
            ]),
        ).toBeCloseTo(2 / 5);
    });
});

describe("what comes next", () => {
    test("sections in order, then the perfect pass", () => {
        expect(nextUp(learning(), {})).toEqual({ kind: "lesson", chunk: 1, section: 0 });
        expect(nextUp(learning({ clean: [[1, 50]] }), {})).toEqual({ kind: "lesson", chunk: 1, section: 2 });
        expect(
            nextUp(
                learning({
                    clean: [
                        [1, 25],
                        [26, 50],
                        [51, 75],
                        [76, 100],
                    ],
                }),
                {},
            ),
        ).toEqual({
            kind: "pass",
            chunk: 1,
        });
    });

    test("a checkpoint after every tenth chunk", () => {
        expect(nextUp(learning({ learned: 10 }), {})).toEqual({ kind: "checkpoint", index: 0 });
        expect(nextUp(learning({ learned: 10, checkpoints: 1 }), {})).toMatchObject({
            kind: "lesson",
            chunk: 11,
        });
        expect(nextUp(learning({ learned: 20, checkpoints: 1 }), {})).toEqual({
            kind: "checkpoint",
            index: 1,
        });
    });

    test("after the last chunk only its checkpoint is left, and it stays", () => {
        expect(nextUp(learning({ learned: 1000, checkpoints: 99 }), {})).toEqual({
            kind: "checkpoint",
            index: 99,
        });
        expect(nextUp(learning({ learned: 1000, checkpoints: 100 }), {})).toEqual({
            kind: "checkpoint",
            index: 99,
        });
    });

    test("new groups use the clean stretches there are", () => {
        const clean = [[1, 25] as const, [26, 50] as const];

        expect(nextUp(learning({ clean }), { 1: [[10, 15], [25], [50]] })).toMatchObject({ section: 2 });
        expect(nextUp(learning({ clean }), { 1: [[20, 20], [60]] })).toMatchObject({ section: 0 });
    });
});

describe("digits learned", () => {
    test("are those of learned chunks and of the sections done after them", () => {
        expect(digitsLearned(learning(), {})).toBe(0);
        expect(digitsLearned(learning({ clean: [[1, 25]] }), {})).toBe(25);
        expect(digitsLearned(learning({ learned: 2, clean: [[201, 250]] }), {})).toBe(250);
    });

    test("don't count a section that was only begun", () => {
        expect(digitsLearned(learning({ clean: [[1, 20]] }), {})).toBe(0);
    });
});
