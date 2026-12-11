import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The web app's emulator tests: run in Node against the Auth and Firestore emulators.
export default defineConfig({
    root: fileURLToPath(new URL("../apps/web", import.meta.url)),
    test: {
        environment: "node",
        include: ["test/emulator/**/*.test.ts"],
        testTimeout: 20_000,
        hookTimeout: 30_000,
        fileParallelism: false,
    },
});
