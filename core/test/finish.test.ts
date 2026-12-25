import { describe, expect, test } from "vitest";

import {
    carryOn,
    checkpointSetup,
    chunkSpan,
    createPiDigits,
    DEFAULT_PLAN,
    digitCoins,
    endSession,
    type Finish,
    finishSession,
    freeSetup,
    hide,
    learningOf,
    lessonSetup,
    mercySetup,
    nextUp,
    type Plan,
    passSetup,
    peek,
    placeSetup,
    planFor,
    practiceSetup,
    press,
    type Run,
    rankedSetup,
    type Session,
    type SessionSetup,
    sectionsOf,
    startSession,
    stepOf,
} from "../src";

const pi = createPiDigits(Array.from({ length: 2500 }, (_, i) => (i * 7 + 3) % 10).join(""));
const when = { day: "2026-12-22", at: 1_766_400_000_000 };

/** One player: sessions go in one after another and every run is kept. */
function player(plans: Record<number, Plan> = {}) {
    const runs: Run[] = [];
    let session: Session | null = null;
    let now = 0;

    const open = (): Session => {
        if (!session) {
            throw new Error("nothing is being typed");
        }

        return session;
    };

    const self = {
        runs,
        get learning() {
            return learningOf(runs);
        },
        start(setup: Omit<SessionSetup, "id">) {
            session = startSession({ id: `s${runs.length}`, ...setup }, now);

            return self;
        },
        right(digits: number) {
            for (let i = 0; i < digits; i++) {
                now += 5000;
                session = press(open(), pi, pi.at(open().reached + 1), now).session;
            }

            return self;
        },
        slip() {
            now += 5000;
            session = press(open(), pi, (pi.at(open().reached + 1) + 1) % 10, now).session;

            return self;
        },
        peek() {
            session = peek(open());

            return self;
        },
        /** Types a whole lesson, or as much of it as `stages` says. */
        lesson(section: number, stages = Number.POSITIVE_INFINITY) {
            const chunk = self.learning.learned + 1;
            const groups = sectionsOf(planFor(plans, chunk), chunk)[section] ?? [];
            self.start(lessonSetup({ chunk, section, groups, before: null, clean: self.learning.clean }));

            for (let done = 0; open().endedAt === null && done < stages; ) {
                session = hide(open(), now);

                if (stepOf(open()).kind === "stage") {
                    done++;
                }

                self.right((open().to ?? 0) - open().from + 1);
                session = carryOn(open(), now);
            }

            return self.finish();
        },
        finish(): Finish | null {
            const done = finishSession({ runs }, endSession(open(), now), when);
            session = null;

            if (done) {
                runs.push(done.run);
            }

            return done;
        },
        sections() {
            for (const section of [0, 1, 2, 3]) {
                self.lesson(section);
            }

            return self;
        },
        /** Learns chunks without playing them one by one. */
        knows(digits: number) {
            self.start(placeSetup()).right(digits).finish();

            return self;
        },
    };

    return self;
}

describe("evidence and pay", () => {
    test("slips don't cost pay, but split what is clean", () => {
        const done = player().start(rankedSetup()).right(4).slip().right(6).finish();

        expect(done?.run).toMatchObject({
            earned: [[1, 10]],
            clean: [
                [1, 4],
                [6, 10],
            ],
            xp: 1250,
        });
    });

    test("groups shown by Peek neither pay nor count", () => {
        const groups = sectionsOf(DEFAULT_PLAN, 1).flat();
        const done = player().start(practiceSetup(1, groups)).right(6).peek().right(9).finish();

        expect(done?.run).toMatchObject({
            earned: [
                [1, 5],
                [11, 15],
            ],
            clean: [
                [1, 5],
                [11, 15],
            ],
            xp: 1000,
            from: 1,
            to: 15,
        });
    });

    test("a session with nothing but help is not saved", () => {
        const groups = sectionsOf(DEFAULT_PLAN, 1).flat();

        expect(player().start(practiceSetup(1, groups)).peek().right(5).finish()).toBeNull();
    });
});

describe("a section", () => {
    test("typing every stage pays for each, and once more for the finished section", () => {
        const done = player().lesson(0);

        // Groups of five and the growing lines: 5 + (5 + 10) + (5 + 15) + (5 + 20) + (5 + 25), then 25 more.
        expect(done?.run).toMatchObject({ mode: "learn", bonus: [[1, 25]], xp: 9500 + 2500, coins: 100 });
    });

    test("leaving halfway pays what was typed, and coming back starts at the next stage", () => {
        const some = player();
        const first = some.lesson(0, 3);

        expect(first?.run).toMatchObject({ bonus: [], xp: 2000 });
        expect(some.lesson(0)?.run).toMatchObject({ bonus: [[1, 25]], xp: 7500 + 2500 });
    });

    test("finishing it again pays no bonus", () => {
        const some = player();
        some.lesson(0);

        expect(some.lesson(0)?.run.bonus ?? []).toEqual([]);
    });

    test("new groups never pay the same digits twice", () => {
        const plans: Record<number, Plan> = {};
        const some = player(plans);
        some.lesson(0);
        plans[1] = [
            [25, 25],
            [25, 25],
        ];

        expect(some.lesson(0)?.run.bonus).toEqual([[26, 50]]);
    });

    test("practice pays and finishes no section", () => {
        const some = player();
        const done = some
            .start(practiceSetup(1, sectionsOf(DEFAULT_PLAN, 1).flat()))
            .right(25)
            .finish();

        expect(done?.run).toMatchObject({ bonus: [], xp: 2500 });
        expect(nextUp(some.learning, {})).toEqual({ kind: "lesson", chunk: 1, section: 0 });
    });
});

describe("learning a chunk", () => {
    test("the perfect pass learns it", () => {
        const some = player().sections();
        const done = some.start(passSetup(1, [])).right(100).finish();

        expect(done?.run).toMatchObject({ learned: [1], checkpoints: [], xp: 10_000 });
        expect(some.learning).toMatchObject({ learned: 1, furthest: 0 });
    });

    test("a slip ends the pass: it pays what was typed and teaches nothing", () => {
        const some = player().sections();
        const done = some.start(passSetup(1, [])).right(62).slip().finish();

        expect(done?.run).toMatchObject({ learned: [], xp: 6200 });
        expect(some.learning).toMatchObject({ learned: 0, furthest: 62 });
    });

    describe.each([
        ["Ranked", rankedSetup()],
        ["No Mercy", mercySetup()],
        ["Free practice", freeSetup({ after: 0, aim: null })],
        ["practice of the chunk", practiceSetup(1, sectionsOf(DEFAULT_PLAN, 1).flat())],
    ])("%s typed clean leaves the path as it was", (_, setup) => {
        test("in the middle of the lessons", () => {
            const some = player();
            some.lesson(0);
            const before = some.learning;

            expect(some.start(setup).right(100).finish()?.run).toMatchObject({
                learned: [],
                checkpoints: [],
            });
            expect(some.learning).toEqual(before);
        });

        test("with every section done", () => {
            const some = player().sections();

            expect(some.start(setup).right(100).finish()?.run.learned).toEqual([]);
            expect(nextUp(some.learning, {})).toEqual({ kind: "pass", chunk: 1 });
        });
    });

    test("showing what you know accepts two slips in a hundred and stops at the third", () => {
        const some = player().start(placeSetup());
        some.right(30).slip().slip().right(170).slip().slip().slip();

        expect(some.finish()?.run.learned).toEqual([1, 2]);
    });

    test("a part of a chunk isn't learned", () => {
        expect(player().start(placeSetup()).right(199).finish()?.run.learned).toEqual([1]);
    });
});

describe("a checkpoint", () => {
    const passed = (some: ReturnType<typeof player>) =>
        some
            .start(checkpointSetup(0, () => 0))
            .right(250)
            .finish();
    const tenChunks = () => {
        const some = player();

        // Shown up to 900, so the tenth chunk is learned alone and the checkpoint stays open.
        some.knows(900);
        some.sections();
        some.start(passSetup(10, [])).right(100).finish();

        return some;
    };

    test("it waits after the tenth chunk, and nothing is learned past it", () => {
        const some = tenChunks();
        const [from] = chunkSpan(11);

        expect(some.learning).toMatchObject({ learned: 10, checkpoints: 0 });
        expect(from).toBe(1001);
        expect(some.start(passSetup(11, [])).right(100).finish()?.run.learned).toEqual([]);
    });

    test("typing its ten lines passes it", () => {
        const some = tenChunks();

        expect(passed(some)?.run).toMatchObject({ checkpoints: [0], learned: [], xp: 25_000 });
        expect(some.learning).toMatchObject({ learned: 10, checkpoints: 1 });
    });

    test("the third slip, or leaving, doesn't", () => {
        const some = tenChunks();
        const setup = checkpointSetup(0, () => 0);

        expect(some.start(setup).right(100).slip().slip().slip().finish()?.run.checkpoints).toEqual([]);
        expect(some.start(setup).right(249).finish()?.run.checkpoints).toEqual([]);
    });

    test("a clean Ranked run over the same digits doesn't", () => {
        const some = tenChunks();

        expect(some.start(rankedSetup()).right(1250).finish()?.run).toMatchObject({
            checkpoints: [],
            learned: [],
        });
    });

    test("showing what you know does", () => {
        expect(player().knows(1100).learning).toMatchObject({ learned: 11, checkpoints: 1 });
    });
});

test("changing the groups of a learned chunk never takes it back", () => {
    const plans: Record<number, Plan> = {};
    const some = player(plans).knows(200);
    plans[1] = [[50, 50]];

    expect(some.learning.learned).toBe(2);
});

describe("coins for digits", () => {
    test("one for every 20, and each place in pi once a day", () => {
        expect(digitCoins([], [[1, 100]])).toBe(5);
        expect(digitCoins([[1, 100]], [[1, 100]])).toBe(0);
        expect(digitCoins([[1, 100]], [[1, 130]])).toBe(1);
        expect(
            digitCoins(
                [],
                [
                    [1, 10],
                    [5, 15],
                    [1, 10],
                ],
            ),
        ).toBe(0);
    });

    test("what is too little for a coin counts on with the next session", () => {
        expect(digitCoins([[1, 15]], [[16, 25]])).toBe(1);
    });

    test("no more than 50 a day, doubled by a booster", () => {
        expect(digitCoins([], [[1, 5000]])).toBe(50);
        expect(digitCoins([[1, 990]], [[1, 5000]])).toBe(1);
        expect(digitCoins([], [[1, 400]], ["coin"])).toBe(40);
        expect(digitCoins([], [[1, 400]], ["xp"])).toBe(20);
    });
});
