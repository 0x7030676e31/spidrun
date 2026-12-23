import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        include: ["firebase/tests/**/*.test.ts", "apps/web/test/emulator/**/*.test.ts"],
        testTimeout: 20_000,
        hookTimeout: 30_000,
        fileParallelism: false,
    },
});
