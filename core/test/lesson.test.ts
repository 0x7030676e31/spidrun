import { describe, expect, test } from "vitest";

import {
    carryOn,
    checkpointSetup,
    createPiDigits,
    DEFAULT_PLAN,
    EASE,
    endSession,
    hide,
    lessonPlace,
    lessonSetup,
    mendSetup,
    passSetup,
    peek,
    placeSetup,
    practiceSetup,
    press,
    repeat,
    type Session,
    type Span,
    STEP_MS,
    setupFor,
    startSession,
    stepOf,
    triesOf,
} from "../src";

const DIGITS = Array.from({ length: 1200 }, (_, i) => (i * 7 + 3) % 10).join("");
const pi = createPiDigits(DIGITS);
const GROUPS: Span[] = [
    [26, 30],
    [31, 35],
    [36, 40],
];
const lesson = (clean: Span[] = [], before: Span | null = null): Session =>
    startSession({ id: "l", ...lessonSetup({ chunk: 1, section: 1, groups: GROUPS, before, clean }) }, 0);

/** Plays with a clock that waits out every lock, so a test says only what is typed. */
function player(start: Session) {
    let session = start;
    let now = 10_000;

    const self = {
        get session() {
            return session;
        },
        key(digit: number, after = 5000) {
            now += after;
            const typed = press(session, pi, digit, now);
            session = typed.session;

            return typed.effect;
        },
        right(digits: number) {
            for (let i = 0; i < digits; i++) {
                self.key(pi.at(session.reached + 1));
            }

            return self;
        },
        slip(after = 5000) {
            return self.key((pi.at(session.reached + 1) + 1) % 10, after);
        },
        apply(change: (session: Session, now: number) => Session) {
            now += 5000;
            session = change(session, now);

            return self;
        },
        /** The rest of the step the player is on. */
        step() {
            return self.right((session.to ?? 0) - session.reached);
        },
        end() {
            return self.apply(endSession);
        },
        at: () => `${stepOf(session).kind} ${session.from}-${session.to}`,
    };

    return self;
}

describe("a lesson", () => {
    test("shows each group, asks for it, then for everything so far, and ends at the first clean section", () => {
        const play = player(lesson());
        const seen: string[] = [];

        while (play.session.endedAt === null) {
            seen.push(play.at());
            play.step();

            if (play.session.paused) {
                play.apply(carryOn);
            }
        }

        expect(seen).toEqual([
            "copy 26-30",
            "stage 26-30",
            "copy 31-35",
            "stage 31-35",
            "stage 26-35",
            "copy 36-40",
            "stage 36-40",
            "stage 26-40",
        ]);
        expect(play.session.complete).toBe(true);
    });

    test("it waits for a tap after a stage, and Repeat asks for the same one again", () => {
        const play = player(lesson()).step().step();

        expect(play.session.paused).toBe(true);
        expect(play.key(pi.at(31))).toBe("ignored");
        expect(play.apply(repeat).at()).toBe("stage 26-30");
        expect(play.step().apply(carryOn).at()).toBe("copy 31-35");
    });

    test("a slip asks for the stage again and brings the weakest group and one more pass at the end", () => {
        const play = player(lesson()).step().right(2);
        play.slip();
        play.step();

        expect(play.at()).toBe("stage 26-30");
        expect(play.session.paused).toBe(false);

        play.step().apply(carryOn).step().step().apply(carryOn);
        play.right(6);
        play.slip();
        play.step().step().apply(carryOn).step().step().apply(carryOn);
        play.right(5);
        play.slip();
        play.step().step().apply(carryOn);

        expect(play.at()).toBe("weakest 31-35");
        expect(play.step().at()).toBe("again 26-40");
        expect(play.step().session.complete).toBe(true);
    });

    test("copying and an assisted group don't count, an unassisted one beside it does", () => {
        const play = player(lesson([[26, 30]]))
            .step()
            .step()
            .apply(carryOn)
            .right(6)
            .apply((session) => peek(session))
            .step()
            .end();

        expect(triesOf(play.session)).toEqual([
            { from: 31, to: 35, slips: [], aided: [] },
            { from: 26, to: 35, slips: [], aided: [[31, 35]] },
        ]);
    });

    test("hiding the digits starts recalling the group from its first digit", () => {
        const play = player(lesson()).right(2).apply(hide);

        expect(play.at()).toBe("stage 26-30");
        expect(play.session.reached).toBe(25);
    });

    test("stages done before are skipped, and so is the warm-up once the section is under way", () => {
        expect(player(lesson([[26, 35]], [21, 25])).at()).toBe("copy 36-40");
        expect(player(lesson([], [21, 25])).at()).toBe("warmup 21-25");
    });

    test("a slip in the warm-up doesn't repeat it", () => {
        const play = player(lesson([], [21, 25]));
        play.slip();

        expect(play.step().at()).toBe("copy 26-30");
    });

    test("the second slip on one digit shows the group up to it for one try", () => {
        const play = player(lesson()).step().right(3);
        play.slip();
        play.step().right(3);
        play.slip();
        play.step();

        expect(play.session.hint).toEqual([26, 28]);
        expect(play.session.aided).toEqual([[26, 30]]);
        expect(play.step().session).toMatchObject({ hint: null, paused: false });
        expect(play.step().session.paused).toBe(true);
    });

    test("leaving keeps finished tries and drops the open one", () => {
        const play = player(lesson()).step().step().apply(carryOn).step().right(3).end();

        expect(triesOf(play.session)).toEqual([{ from: 26, to: 30, slips: [], aided: [] }]);
        expect(play.session.complete).toBe(false);
    });
});

describe("lessons forgive", () => {
    test("a wrong key just after a stage appears puts it back to its start and isn't a slip", () => {
        const play = player(lesson());
        play.step();
        play.key(pi.at(26), STEP_MS + 100);

        expect(play.slip(100)).toBe("forgiven");
        expect(play.session).toMatchObject({ reached: 25, slips: [] });
        expect(play.slip(EASE.more - 1)).toBe("forgiven");
        expect(play.slip(EASE.most)).toBe("wrong");
    });

    test("after a slip more wrong keys don't count for a while and the right one does", () => {
        const play = player(lesson()).step().right(2);
        play.slip();

        expect(play.slip(EASE.slip - 1)).toBe("forgiven");
        expect(play.session.slips).toEqual([28]);
        expect(play.key(pi.at(28), 1)).toBe("right");
    });

    test("other modes don't", () => {
        const play = player(startSession({ id: "p", ...practiceSetup(1, []) }));

        play.slip(1);
        expect(play.slip(400)).toBe("wrong");
    });
});

describe("the perfect pass", () => {
    test("a hundred digits; the first slip ends it and Peek does nothing", () => {
        const play = player(startSession({ id: "p", ...passSetup(2, []) }));

        expect(play.at()).toBe("type 101-200");
        expect(peek(play.session)).toBe(play.session);
        play.right(62);
        play.slip();
        expect(play.session).toMatchObject({ complete: false, reached: 162, slips: [163] });
        expect(play.session.endedAt).not.toBeNull();
        expect(player(startSession({ id: "p", ...passSetup(2, []) })).step().session.complete).toBe(true);
    });
});

describe("a checkpoint", () => {
    const setup = checkpointSetup(0, () => 0.99);

    test("one line of 25 from each of the ten chunks", () => {
        expect(setup.steps.map((step) => Math.ceil(step.from / 100)).sort((a, b) => a - b)).toEqual([
            1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
        ]);
        expect(setup.steps.every((step) => (step.to ?? 0) - step.from === 24 && step.from % 25 === 1)).toBe(
            true,
        );
    });

    test("two misses are allowed and the third ends it", () => {
        const play = player(startSession({ id: "c", ...setup })).step();
        play.slip();
        play.step();
        play.slip();
        expect(play.session.endedAt).toBeNull();
        play.right(4);
        play.slip();
        expect(play.session).toMatchObject({ complete: false, lives: 0 });
        expect(triesOf(play.session)).toHaveLength(3);
    });
});

describe("showing what you know", () => {
    test("every hundred starts with all three lives", () => {
        const play = player(startSession({ id: "k", ...placeSetup() }));
        play.slip();
        play.slip();
        play.right(99);
        expect(play.session.lives).toBe(1);
        play.right(1);
        expect(play.session.lives).toBe(3);
        play.slip();
        play.slip();
        play.slip();
        expect(play.session).toMatchObject({ reached: 100, lives: 0 });
        expect(play.session.endedAt).not.toBeNull();
    });
});

describe("starting", () => {
    const first = (chunk: number, section: number) =>
        setupFor(
            { mode: "learn", chunk, section },
            {
                learning: { learned: 0, checkpoints: 0, clean: [], furthest: 0 },
                recall: { chunks: [], weak: [], reviews: 0, reviewed: null, kept: 0 },
                plans: { 1: [[60, 40]], 2: DEFAULT_PLAN },
                random: () => 0,
            },
        ).steps[0];

    test("a section begins with the group before it, also from the chunk before", () => {
        expect(first(2, 1)).toEqual({ kind: "warmup", from: 121, to: 125 });
        expect(first(2, 0)).toEqual({ kind: "warmup", from: 61, to: 100 });
        expect(first(1, 0)).toEqual({ kind: "copy", from: 1, to: 60 });
    });

    test("a section that isn't there is refused", () => {
        expect(() => first(1, 1)).toThrow(RangeError);
    });
});

describe("the place in a lesson", () => {
    const at = (session: Session) => {
        const { stage, stages, next } = lessonPlace(session);

        return [stage, stages, next?.kind ?? null, next?.from ?? null];
    };

    test("copying belongs to its stage, and the next one is named", () => {
        const some = player(lesson());

        expect(at(some.session)).toEqual([1, 5, "stage", 26]);
        some.right(5);
        expect(at(some.session)).toEqual([1, 5, "copy", 31]);
    });

    test("stages from an earlier lesson stay in the count", () => {
        expect(at(lesson([[26, 35]]))).toEqual([4, 5, "stage", 36]);
    });

    test("a warm-up isn't a stage", () => {
        expect(at(lesson([], [21, 25]))).toEqual([0, 5, "copy", 26]);
    });

    test("the extra practice shows once something slipped", () => {
        const clean = lesson([
            [26, 35],
            [36, 40],
        ]);
        expect(at(clean)).toEqual([5, 5, null, null]);

        const slipped = player(clean);
        slipped.slip();
        slipped.right(15);
        expect(at(slipped.session)).toEqual([5, 7, "weakest", 26]);
    });
});

describe("mending a group", () => {
    const spans = (position: number) =>
        mendSetup(position, GROUPS).steps.map(({ kind, from, to }) => [kind, from, to]);

    test("it's seen, asked for, and joined to the one before it, or after the first", () => {
        expect(spans(33)).toEqual([
            ["copy", 31, 35],
            ["stage", 31, 35],
            ["stage", 26, 35],
        ]);
        expect(spans(26).at(-1)).toEqual(["stage", 26, 35]);
        expect(mendSetup(50, [[1, 100]]).steps).toHaveLength(2);
    });

    test("it ends with its last stage, also after a slip", () => {
        const some = player(startSession({ id: "m", ...mendSetup(33, GROUPS) }));
        some.right(5);
        some.slip();
        some.right(5).right(5);
        expect(some.session.paused).toBe(true);
        some.apply(carryOn).right(10);
        expect(some.session.complete).toBe(true);
    });
});
