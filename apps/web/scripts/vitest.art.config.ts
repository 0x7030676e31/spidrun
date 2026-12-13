import solid from "vite-plugin-solid";
import { defineConfig } from "vitest/config";

// Runs scripts/*.art.tsx: renders and writes the Android widget art. Not part of the test suite.
export default defineConfig({
    root: import.meta.dirname,
    plugins: [solid()],
    test: {
        environment: "jsdom",
        include: ["*.art.tsx"],
    },
});
