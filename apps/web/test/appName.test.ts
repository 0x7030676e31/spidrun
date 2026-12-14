import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import config from "../capacitor.config";

const read = (path: string): string => readFileSync(join(__dirname, "..", path), "utf8");

describe("the app's name", () => {
    it("is Spidrun on the home screen and in the app switcher", () => {
        const strings = read("android/app/src/main/res/values/strings.xml");

        expect(strings).toContain('<string name="app_name">Spidrun</string>');
        expect(strings).toContain('<string name="title_activity_main">Spidrun</string>');
        expect(config.appName).toBe("Spidrun");
    });

    it("is Spidrun when the website is installed", () => {
        const manifest = JSON.parse(read("public/manifest.webmanifest")) as {
            name: string;
            short_name: string;
        };

        expect(manifest.name).toBe("Spidrun");
        expect(manifest.short_name).toBe("Spidrun");
    });

    it("keeps the package id, so installs keep updating", () => {
        expect(config.appId).toBe("com.spidrun.app");
    });
});
