import solid from "vite-plugin-solid";
import { defineConfig } from "vitest/config";

import { buildDefines } from "./buildInfo";

export default defineConfig({
    root: import.meta.dirname,
    plugins: [solid()],
    define: buildDefines(),
    test: {
        environment: "jsdom",
        include: ["test/**/*.test.{ts,tsx}"],
        exclude: ["test/emulator/**", "node_modules/**"],
        globals: false,
        setupFiles: ["test/support/setup.ts"],
    },
});
