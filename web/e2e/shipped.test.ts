import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";

import { ALL_DESIGNS } from "../src/dev/designs";

test("the app that ships has none of the dev tools in it", () => {
    const dist = resolve(import.meta.dirname, "../dist");
    const marks = [
        "spidrun:dev",
        "spidrun/dev",
        "Dev tools",
        // Lines for the log of the dev build.
        "is changing the screen",
        "ledger entries",
        ...Object.values(ALL_DESIGNS).map(({ name }) => name),
    ];
    const files = readdirSync(dist, { recursive: true, encoding: "utf8" }).filter((file) =>
        /\.(js|css|html)$/.test(file),
    );
    const found = files.filter((file) => {
        const text = readFileSync(join(dist, file), "utf8");

        return marks.some((mark) => text.includes(mark));
    });

    expect(files.length).toBeGreaterThan(4);
    expect(found).toEqual([]);
});
