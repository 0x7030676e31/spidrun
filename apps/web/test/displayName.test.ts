import { describe, expect, it } from "vitest";

import { displayNameOf } from "../src/lib/displayName";
import type { AppUser } from "../src/state/AppState";

const user = (overrides: Partial<AppUser>): AppUser => ({
    uid: "u",
    isAnonymous: false,
    displayName: null,
    email: null,
    provider: null,
    ...overrides,
});

describe("displayNameOf", () => {
    it("prefers the account's name", () => {
        expect(displayNameOf(user({ displayName: "Ada Lovelace", email: "ada@x.io" }))).toBe("Ada Lovelace");
    });

    it("falls back to the email's name, then Player", () => {
        expect(displayNameOf(user({ email: "ada@x.io" }))).toBe("ada");
        expect(displayNameOf(user({ displayName: "  " }))).toBe("Player");
        expect(displayNameOf(user({}))).toBe("Player");
    });

    it("calls guests and nobody Guest", () => {
        expect(displayNameOf(user({ isAnonymous: true, displayName: "x" }))).toBe("Guest");
        expect(displayNameOf(null)).toBe("Guest");
    });
});
