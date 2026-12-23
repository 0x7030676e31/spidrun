import { defineConfig } from "vitest/config";

export default defineConfig({
    define: { __DEV_UI__: false },
    test: {
        include: ["firebase/test/**/*.test.ts", "web/test/emulator/**/*.test.ts"],
        testTimeout: 20_000,
        hookTimeout: 30_000,
        fileParallelism: false,
    },
});
