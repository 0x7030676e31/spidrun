import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { render } from "@solidjs/testing-library";
import { expect, test } from "vitest";

import Rho, { type RhoMood } from "../src/components/Rho/Rho";
import { renderBadgeArtKt, renderColorsKt, renderConstantsKt } from "./widgetArt";

const ANDROID = `${resolve(import.meta.dirname, "../android/app/src/main")}/`;
const KOTLIN = `${ANDROID}java/com/spidrun/app/widgets/`;
const tokens = readFileSync(resolve(import.meta.dirname, "../src/styles/tokens.scss"), "utf8");
const palettes = readFileSync(resolve(import.meta.dirname, "../src/styles/_palettes.scss"), "utf8");
const MOODS: RhoMood[] = ["waving", "thinking", "sleepy", "oops", "worried", "angry", "proud", "cheer"];
// 112 dp at xxxhdpi.
const PX = 448;
// Rho's few theme colours, fixed for art that sits on any widget.
const FIXED: Record<string, string> = { "var(--text-2)": "#8a979e", "var(--line)": "#8a979e33" };

test("writes the widget Kotlin and Rho art", () => {
    writeFileSync(`${KOTLIN}WidgetColors.kt`, renderColorsKt(tokens, palettes));
    writeFileSync(`${KOTLIN}BadgeArt.kt`, renderBadgeArtKt());
    writeFileSync(`${KOTLIN}WidgetConstants.kt`, renderConstantsKt());

    for (const mood of MOODS) {
        const { container, unmount } = render(() => <Rho mood={mood} size={PX} />);
        // jsdom serialises as HTML, without the namespace an SVG file needs.
        let svg = container.innerHTML.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');

        for (const [from, to] of Object.entries(FIXED)) {
            svg = svg.replaceAll(from, to);
        }

        const png = new Resvg(svg, { fitTo: { mode: "width", value: PX } }).render().asPng();
        writeFileSync(`${ANDROID}res/drawable-nodpi/rho_${mood}.png`, png);
        expect(png.length).toBeGreaterThan(0);
        unmount();
    }
    // A cold run renders eight PNGs past the default 5 s.
}, 60_000);
