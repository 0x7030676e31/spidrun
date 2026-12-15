import { describe, expect, it } from "vitest";

import {
    defaultProfile,
    normalizeFrontier,
    normalizeGoal,
    normalizeHintDelaySec,
    type Profile,
    sanitizeProfile,
} from "../src/settings/profile";

const full: Profile = {
    keypad: "calculator",
    keypadSize: "l",
    keypadHand: "left",
    keyShape: "wide",
    zero: "left",
    swapActions: true,
    inputStyle: "runway",
    timer: "end",
    digitGroup: 20,
    volume: 30,
    vibration: 1,
    hintDelaySec: 5,
    scramble: "perDigit",
    goal: 300,
    frontier: 4,
    rollover: [
        { hour: 3, effectiveFrom: "2026-01-01" },
        { hour: 0, effectiveFrom: "2026-03-01" },
    ],
    referenceBest: { value: 120, rebasedOn: "2026-02-02" },
    theme: "light",
    palette: "grape",
    showGoalProgress: false,
    layouts: { "2": { breaks: [10, 20], sections: [10], changedAt: 5 } },
    purchases: [{ day: "2026-12-14", item: "look:cap", price: 150 }],
    claims: [{ day: "2026-12-14", quest: 1, decimals: 40 }],
    masteryClaims: [],
    look: "cap",
};

describe("defaultProfile", () => {
    it("has the documented defaults", () => {
        expect(defaultProfile()).toEqual({
            keypad: "phone",
            keypadSize: "m",
            keypadHand: "center",
            keyShape: "square",
            zero: "middle",
            swapActions: false,
            inputStyle: "classic",
            timer: "live",
            digitGroup: 10,
            volume: 50,
            vibration: 2,
            hintDelaySec: null,
            scramble: "off",
            goal: null,
            frontier: 1,
            rollover: [],
            referenceBest: null,
            theme: "system",
            palette: "lime",
            showGoalProgress: true,
            layouts: {},
            purchases: [],
            claims: [],
            masteryClaims: [],
            look: null,
        });
    });
});

describe("sanitizeProfile", () => {
    it.each([null, 42, "x", [], { keypad: "x" }])("falls back to defaults for %j", (raw) => {
        expect(sanitizeProfile(raw)).toEqual(defaultProfile());
    });

    it("round-trips a valid full profile", () => {
        expect(sanitizeProfile(structuredClone(full))).toEqual(full);
    });

    it("falls back per field", () => {
        const profile = sanitizeProfile({ ...full, keypad: "x", zero: "top", timer: "end" });

        expect(profile.keypad).toBe("phone");
        expect(profile.zero).toBe("middle");
        expect(profile.timer).toBe("end");
    });

    it("carries the old sound and haptics switches over to volume and vibration", () => {
        expect(sanitizeProfile({ sound: false, haptics: false })).toMatchObject({ volume: 0, vibration: 0 });
        expect(sanitizeProfile({ sound: true, haptics: true })).toMatchObject({ volume: 50, vibration: 2 });
        expect(sanitizeProfile({ sound: false, volume: 70 }).volume).toBe(70);
    });

    it("keeps volume as a whole number from 0 to 100 and vibration from 0 to 3", () => {
        expect(sanitizeProfile({ volume: 101, vibration: 4 })).toMatchObject({ volume: 50, vibration: 2 });
        expect(sanitizeProfile({ volume: 2.5, vibration: -1 })).toMatchObject({ volume: 50, vibration: 2 });
        expect(sanitizeProfile({ volume: 0, vibration: 3 })).toMatchObject({ volume: 0, vibration: 3 });
    });

    it("drops the idle timeout, a fixed Ranked rule now", () => {
        expect(sanitizeProfile({ ...full, idleTimeoutMs: 120_000 })).not.toHaveProperty("idleTimeoutMs");
    });

    it("drops the whole rollover list when unsorted or out of range", () => {
        const unsorted = [
            { hour: 3, effectiveFrom: "2026-03-01" },
            { hour: 1, effectiveFrom: "2026-01-01" },
        ];
        const tooLate = [{ hour: 5, effectiveFrom: "2026-01-01" }];
        const badDay = [{ hour: 1, effectiveFrom: "soon" }];

        expect(sanitizeProfile({ rollover: unsorted }).rollover).toEqual([]);
        expect(sanitizeProfile({ rollover: tooLate }).rollover).toEqual([]);
        expect(sanitizeProfile({ rollover: badDay }).rollover).toEqual([]);
    });

    it("keeps only valid layouts", () => {
        const layouts = {
            "1": { breaks: [10, 20], sections: [10], changedAt: 1 },
            "2": { breaks: [20, 10], sections: [], changedAt: 1 },
            "3": { breaks: [10], sections: [20], changedAt: 1 },
            "0": { breaks: [10], sections: [], changedAt: 1 },
            "-2": { breaks: [10], sections: [], changedAt: 1 },
            "1.5": { breaks: [10], sections: [], changedAt: 1 },
            x: { breaks: [10], sections: [], changedAt: 1 },
            "4": { breaks: [10], sections: [], changedAt: -1 },
        };

        expect(sanitizeProfile({ layouts }).layouts).toEqual({ "1": layouts["1"] });
    });

    it("clamps frontier to at least 1", () => {
        expect(sanitizeProfile({ frontier: 0 }).frontier).toBe(1);
        expect(sanitizeProfile({ frontier: 7 }).frontier).toBe(7);
    });

    it("turns a non-positive goal into null", () => {
        expect(sanitizeProfile({ goal: 0 }).goal).toBeNull();
        expect(sanitizeProfile({ goal: -5 }).goal).toBeNull();
        expect(sanitizeProfile({ goal: 100 }).goal).toBe(100);
    });

    it("accepts only 10 or 20 as digit group", () => {
        expect(sanitizeProfile({ digitGroup: 15 }).digitGroup).toBe(10);
        expect(sanitizeProfile({ digitGroup: 20 }).digitGroup).toBe(20);
    });

    it("keeps a valid theme and defaults a missing or unknown one to system", () => {
        const { theme: _, ...noTheme } = full;

        expect(sanitizeProfile(full).theme).toBe("light");
        expect(sanitizeProfile(noTheme).theme).toBe("system");
        expect(sanitizeProfile({ ...full, theme: "blue" }).theme).toBe("system");
    });

    it("keeps a valid palette and defaults a missing or unknown one to lime", () => {
        const { palette: _, ...noPalette } = full;

        expect(sanitizeProfile(full).palette).toBe("grape");
        expect(sanitizeProfile(noPalette).palette).toBe("lime");
        expect(sanitizeProfile({ ...full, palette: "teal" }).palette).toBe("lime");
    });

    it("keeps showGoalProgress only as a boolean", () => {
        expect(sanitizeProfile(full).showGoalProgress).toBe(false);
        expect(sanitizeProfile({ ...full, showGoalProgress: "no" }).showGoalProgress).toBe(true);
    });

    it("ignores a stored keypadWideKeys", () => {
        expect(sanitizeProfile({ ...full, keypadWideKeys: true })).not.toHaveProperty("keypadWideKeys");
    });

    it("accepts hint delay as null or 1 to 30", () => {
        expect(sanitizeProfile({ hintDelaySec: 0 }).hintDelaySec).toBeNull();
        expect(sanitizeProfile({ hintDelaySec: 31 }).hintDelaySec).toBeNull();
        expect(sanitizeProfile({ hintDelaySec: 2.5 }).hintDelaySec).toBeNull();
        expect(sanitizeProfile({ hintDelaySec: 30 }).hintDelaySec).toBe(30);
    });

    it("validates the reference best", () => {
        expect(
            sanitizeProfile({ referenceBest: { value: -1, rebasedOn: "2026-01-01" } }).referenceBest,
        ).toBeNull();
        expect(sanitizeProfile({ referenceBest: { value: 5, rebasedOn: "x" } }).referenceBest).toBeNull();
    });
});

describe("field normalizers", () => {
    it("normalizes the hint delay", () => {
        expect(normalizeHintDelaySec(5)).toBe(5);
        expect(normalizeHintDelaySec(0)).toBeNull();
        expect(normalizeHintDelaySec(31)).toBeNull();
        expect(normalizeHintDelaySec(2.5)).toBeNull();
        expect(normalizeHintDelaySec(null)).toBeNull();
    });

    it("normalizes the goal", () => {
        expect(normalizeGoal(300)).toBe(300);
        expect(normalizeGoal(0)).toBeNull();
        expect(normalizeGoal(Number.NaN)).toBeNull();
        expect(normalizeGoal("x")).toBeNull();
    });

    it("normalizes the frontier", () => {
        expect(normalizeFrontier(7.9)).toBe(7);
        expect(normalizeFrontier(0)).toBe(1);
        expect(normalizeFrontier(Number.NaN)).toBe(1);
    });
});
