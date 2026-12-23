import { nextUp, overview, setupFor } from "@spidrun/core";
import { describe, expect, test } from "vitest";

import { PLAYERS } from "../src/dev/players";
import { SCENES } from "../src/dev/scenes";

const DAY = "2026-12-22";
const NOW = new Date(2026, 11, 22, 12).getTime();

describe("made-up players", () => {
    const next = (id: keyof typeof PLAYERS) => nextUp(overview(PLAYERS[id].runs(DAY, NOW), DAY).learning, {});

    test("stand where their names say", () => {
        expect(next("new")).toEqual({ kind: "lesson", chunk: 1, section: 0 });
        expect(next("week")).toEqual({ kind: "lesson", chunk: 4, section: 1 });
        expect(next("month")).toEqual({ kind: "lesson", chunk: 18, section: 3 });
        expect(next("ready")).toEqual({ kind: "pass", chunk: 18 });
        expect(next("checkpoint")).toEqual({ kind: "checkpoint", index: 0 });
        expect(next("all")).toEqual({ kind: "checkpoint", index: 99 });
    });

    test("kept their streak until yesterday", () => {
        expect(overview(PLAYERS.month.runs(DAY, NOW), DAY).streak).toBe(23);
        expect(overview(PLAYERS.new.runs(), DAY).fresh).toBe(true);
    });
});

test("every scene has a name of its own per player and starts something that exists", () => {
    const scenes = Object.values(SCENES).flat();

    expect(new Set(scenes.map(({ name, player }) => `${name}/${player}`)).size).toBe(scenes.length);

    for (const { activity, player } of scenes) {
        const { learning, recall } = overview(PLAYERS[player].runs(DAY, NOW), DAY);

        if (activity) {
            expect(() => setupFor(activity, { learning, recall, plans: {}, random: () => 0 })).not.toThrow();
        }
    }
});
