import type { QuestKind } from "@spidrun/core";
import { expect, test } from "vitest";

import { inColors } from "../src/lib/questLook";

const kinds = (...all: QuestKind[]): QuestKind[] =>
    inColors(all.map((kind) => ({ kind }))).map(({ kind }) => kind);

test("quests about learning come before those about a number to beat, each in the order they had", () => {
    expect(kinds("digits", "run", "learn")).toEqual(["digits", "learn", "run"]);
    expect(kinds("speed", "mercy", "review")).toEqual(["review", "speed", "mercy"]);
    expect(kinds("chunks", "sequence")).toEqual(["chunks", "sequence"]);
});
