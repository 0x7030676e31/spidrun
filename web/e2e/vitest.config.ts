import { defineConfig } from "vitest/config";

// The built site in a real browser. Run `bun run build` first.
export default defineConfig({
    root: import.meta.dirname,
    test: {
        include: ["*.test.ts"],
        testTimeout: 40_000,
        hookTimeout: 40_000,
        fileParallelism: false,
    },
});
