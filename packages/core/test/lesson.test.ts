import { describe, expect, test } from "vitest";

import {
    chunkLessonPieces,
    createLesson,
    LESSON_STALL_MS,
    type LessonState,
    lessonAction,
    lessonRecord,
    lessonSteps,
    sectionLessonPieces,
} from "../src/lessons/lesson";
import { pi } from "./helpers";

const P1 = { from: 1, to: 3 };
const P2 = { from: 4, to: 6 };
const P3 = { from: 7, to: 10 };
const range = (s: { from: number; to: number }) => `${s.from}-${s.to}`;

function typeRange(state: LessonState, from: number, to: number, t = 1000): LessonState {
    let s = state;

    for (let pos = from; pos <= to; pos++) {
        s = lessonAction(pi, s, { type: "digit", digit: pi.at(pos), t });
    }

    return s;
}

const watched = (s: LessonState, t = 0): LessonState => lessonAction(pi, s, { type: "previewDone", t });
const wrong = (s: LessonState): number => (pi.at(s.steps[s.index]?.from ?? 1) + 1) % 10;

describe("lesson steps", () => {
    test("teach each piece, build them up, then the whole range unaided", () => {
        const steps = lessonSteps([P1, P2, P3]);

        expect(steps.map((s) => [range(s), s.preview, s.repeats, s.speed])).toEqual([
            ["1-3", true, 2, 0],
            ["4-6", true, 2, 0],
            ["1-6", true, 1, 1],
            ["7-10", true, 2, 0],
            ["1-10", true, 1, 1],
            ["1-10", false, 2, 2],
        ]);
    });

    test("one piece: watch, type twice, then twice unaided", () => {
        expect(lessonSteps([P1]).map((s) => [range(s), s.preview, s.repeats])).toEqual([
            ["1-3", true, 2],
            ["1-3", false, 2],
        ]);
    });

    test("two pieces: each piece, the whole at the faster speed, then unaided", () => {
        expect(lessonSteps([P1, P2]).map((s) => [range(s), s.preview, s.repeats, s.speed])).toEqual([
            ["1-3", true, 2, 0],
            ["4-6", true, 2, 0],
            ["1-6", true, 1, 1],
            ["1-6", false, 2, 2],
        ]);
    });

    test("speeds up each time the same digits are previewed again, up to fastest", () => {
        const steps = lessonSteps([P1, P2, P3, { from: 11, to: 12 }]);

        expect(steps.find((s) => range(s) === "1-6")?.speed).toBe(1);
        expect(steps.find((s) => range(s) === "1-10")?.speed).toBe(1);
        expect(steps.find((s) => range(s) === "1-12" && s.preview)?.speed).toBe(1);
    });

    test("section pieces are its groups; chunk pieces are its sections", () => {
        const layout = { breaks: [10, 20, 30], sections: [20] };

        expect(sectionLessonPieces(1, layout, 0)).toEqual([
            { from: 1, to: 10 },
            { from: 11, to: 20 },
        ]);
        expect(sectionLessonPieces(1, layout, 1)).toEqual([
            { from: 21, to: 30 },
            { from: 31, to: 100 },
        ]);
        expect(chunkLessonPieces(2, layout)).toEqual([
            { from: 101, to: 120 },
            { from: 121, to: 200 },
        ]);
    });
});

describe("lesson state", () => {
    test("starts by previewing the first piece, then takes input", () => {
        const s = createLesson(lessonSteps([P1, P2]));

        expect(s.phase).toBe("watch");
        expect(s.replay).toEqual({ from: 1, to: 3, speed: 0 });
        expect(watched(s).phase).toBe("type");
    });

    test("a digit typed while a preview plays ends it and counts", () => {
        const s = createLesson(lessonSteps([P1]));
        const next = lessonAction(pi, s, { type: "digit", digit: pi.at(1), t: 0 });

        expect([next.phase, next.typed, next.last]).toEqual(["type", 1, "correct"]);
    });

    test("a wrong digit typed while a preview plays replays it", () => {
        const s = createLesson(lessonSteps([P1]));
        const next = lessonAction(pi, s, { type: "digit", digit: wrong(s), t: 0 });

        expect([next.phase, next.typed, next.last]).toEqual(["watch", 0, "wrong"]);
    });

    test("moves on after the piece is typed clean twice", () => {
        let s = watched(createLesson(lessonSteps([P1, P2])));

        s = typeRange(s, 1, 3);

        expect([s.index, s.cleanCount, s.typed]).toEqual([0, 1, 0]);

        s = typeRange(s, 1, 3);

        expect([s.index, s.phase]).toEqual([1, "watch"]);
        expect(s.replay).toEqual({ from: 4, to: 6, speed: 0 });
    });

    test("a wrong digit restarts the step and replays its pattern", () => {
        let s = watched(createLesson(lessonSteps([P1, P2])));

        s = typeRange(s, 1, 3);
        s = typeRange(s, 1, 2);
        s = lessonAction(pi, s, { type: "digit", digit: (pi.at(3) + 1) % 10, t: 2000 });

        expect([s.index, s.cleanCount, s.typed, s.phase, s.last]).toEqual([0, 0, 0, "watch", "wrong"]);
        expect(s.replay).toEqual({ from: 1, to: 3, speed: 0 });
    });

    test("a wrong digit in an unaided step replays at the fastest speed", () => {
        let s = createLesson(lessonSteps([P1]));
        s = watched(s);
        s = typeRange(typeRange(s, 1, 3), 1, 3);

        expect([s.index, s.phase, s.replay]).toEqual([1, "type", null]);

        s = lessonAction(pi, s, { type: "digit", digit: wrong(s), t: 3000 });

        expect(s.replay).toEqual({ from: 1, to: 3, speed: 2 });
    });

    test(`replays the rest of the piece after ${LESSON_STALL_MS} ms without input`, () => {
        let s = watched(createLesson(lessonSteps([P1, P2])), 0);
        s = lessonAction(pi, s, { type: "digit", digit: pi.at(1), t: 1000 });

        expect(lessonAction(pi, s, { type: "tick", t: 1000 + LESSON_STALL_MS - 1 }).phase).toBe("type");

        s = lessonAction(pi, s, { type: "tick", t: 1000 + LESSON_STALL_MS });

        expect([s.phase, s.typed, s.attemptClean]).toEqual(["watch", 1, false]);
        expect(s.replay).toEqual({ from: 2, to: 3, speed: 0 });

        s = typeRange(watched(s, 9500), 2, 3, 9600);

        expect([s.cleanCount, s.typed]).toEqual([0, 0]);
    });

    test("an unaided step also replays when you stall before its first digit", () => {
        let s = watched(createLesson(lessonSteps([P1])));
        s = typeRange(typeRange(s, 1, 3, 1000), 1, 3, 1000);

        expect(s.phase).toBe("type");

        s = lessonAction(pi, s, { type: "tick", t: 1000 + LESSON_STALL_MS });

        expect(s.replay).toEqual({ from: 1, to: 3, speed: 2 });
    });

    test("ends after the last step", () => {
        let s = watched(createLesson(lessonSteps([P1])));
        s = typeRange(typeRange(s, 1, 3), 1, 3);
        s = typeRange(typeRange(s, 1, 3), 1, 3);

        expect([s.phase, s.last]).toEqual(["done", "lessonDone"]);
    });

    test("a preview ending clears the last event, so nothing sounds twice", () => {
        const s = createLesson(lessonSteps([P1, P2]));
        const replaying = lessonAction(pi, watched(s), { type: "digit", digit: wrong(s), t: 10 });

        expect(replaying.last).toBe("wrong");
        expect(watched(replaying, 20).last).toBeNull();
    });
});

describe("lessonRecord", () => {
    test("records the lesson's range, every correct digit, the wrong positions and the time taken", () => {
        let s = watched(createLesson(lessonSteps([P1])), 5000);
        s = lessonAction(pi, s, { type: "digit", digit: wrong(s), t: 6000 });
        s = watched(s, 7000);
        s = typeRange(s, 1, 3, 8000);
        s = typeRange(s, 1, 3, 9000);

        const record = lessonRecord(s, { chunk: 1, localDay: "2026-12-14", inputStyle: "classic" });

        expect(record).toMatchObject({
            mode: "lesson",
            startDigit: 1,
            endPos: 3,
            digits: 6,
            mistakes: [1],
            chunkTarget: 1,
            durationMs: 3000,
            createdAt: 6000,
            localDay: "2026-12-14",
            livesLeft: null,
            threshold: null,
        });
    });
});
