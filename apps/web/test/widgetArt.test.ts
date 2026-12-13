import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { renderBadgeArtKt, renderColorsKt, renderConstantsKt } from "../scripts/widgetArt";

const web = resolve(import.meta.dirname, "..");
const read = (path: string): string => readFileSync(resolve(web, path), "utf8");
const kotlin = (name: string): string => read(`android/app/src/main/java/com/spidrun/app/widgets/${name}.kt`);
const tokens = read("src/styles/tokens.scss");
const palettes = read("src/styles/_palettes.scss");

describe("generated widget code", () => {
    // Run `bun run gen:widget-art` after changing the styles, the badge or the widget ranges.
    it("matches the styles, the badge art and core's constants", () => {
        expect(kotlin("WidgetColors")).toBe(renderColorsKt(tokens, palettes));
        expect(kotlin("BadgeArt")).toBe(renderBadgeArtKt());
        expect(kotlin("WidgetConstants")).toBe(renderConstantsKt());
    });

    it("keeps each theme's base colours and each palette's accent", () => {
        const kt = renderColorsKt(tokens, palettes);

        expect(kt).toContain("bg = 0xFF11171B.toInt()");
        expect(kt).toContain("bg = 0xFFF4F6F7.toInt()");
        expect(kt).toContain('"grape" -> Accent(go = 0xFFA974FF.toInt()');
    });
});
