import { describe, expect, it } from "vitest";

import { credentialFor } from "../src/lib/nativeAuth";

describe("credentialFor", () => {
    it("makes a Google credential from the native ID token", () => {
        const credential = credentialFor("google", { idToken: "id-token" });

        expect(credential.providerId).toBe("google.com");
        expect(credential.toJSON()).toMatchObject({ idToken: "id-token" });
    });

    it("makes a GitHub credential from the native access token", () => {
        const credential = credentialFor("github", { accessToken: "access-token" });

        expect(credential.providerId).toBe("github.com");
        expect(credential.toJSON()).toMatchObject({ accessToken: "access-token" });
    });

    it("fails when the sign-in brought back no token", () => {
        expect(() => credentialFor("google", null)).toThrow();
        expect(() => credentialFor("github", { idToken: "only-id" })).toThrow();
    });
});
