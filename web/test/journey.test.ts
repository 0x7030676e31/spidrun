import { expect, test } from "vitest";

import { LANDS, landOf, sameTrip, tripTo } from "../src/screens/journey/lands";
import { passedWords, wordsOf } from "../src/screens/journey/words";

test("a further goal leads through a later land, and the last one has no end", () => {
    expect([5, 100, 101, 500, 1000, 100_000].map((goal) => landOf(goal).id)).toEqual([
        "village",
        "village",
        "meadow",
        "lake",
        "canyon",
        "stars",
    ]);
    expect(LANDS.map(({ upTo }) => upTo)).toEqual([...LANDS.map(({ upTo }) => upTo)].sort((a, b) => a - b));
});

test("a road starts at the goal before it, and turns the other way when the land is the same", () => {
    const first = tripTo(500, [100]);
    const second = tripTo(400, [100, 350]);

    expect([first.start, first.isFlipped]).toEqual([100, false]);
    expect([second.start, second.isFlipped]).toEqual([350, true]);
    expect(sameTrip(first, tripTo(500, [100]))).toBe(true);
    expect(sameTrip(first, second)).toBe(false);
});

test("the words tell how far the next stop is, then the goal, and what comes after it", () => {
    const trip = { ...tripTo(100, []), stops: [20, 40, 60, 80] };

    expect(wordsOf({ trip, digits: 32 }, 32)).toEqual(["8 to the next stop", "32 of 100 digits"]);
    expect(wordsOf({ trip, digits: 80 }, 80)).toEqual(["20 to your goal", "80 of 100 digits"]);
    expect(wordsOf({ trip, digits: 100 }, 100)).toEqual(["You reached 100!", "Next: the meadow"]);
    expect(wordsOf({ trip: tripTo(100_000, []), digits: 100_000 }, 100_000)[1]).toBe(
        "That's every digit in the app.",
    );
});

test("the stops a run got past are named, or counted when there are many", () => {
    expect(passedWords([])).toBe("");
    expect(passedWords([20])).toBe("You passed 20!");
    expect(passedWords([20, 40])).toBe("You passed 20 and 40!");
    expect(passedWords([20, 40, 60])).toBe("You passed 3 stops!");
});
