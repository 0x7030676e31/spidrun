import { defineConfig } from "vite";
import solid from "vite-plugin-solid";

import { buildDefines } from "./buildInfo";

export default defineConfig({
    plugins: [solid()],
    define: buildDefines(),
    build: { target: "es2022" },
});
