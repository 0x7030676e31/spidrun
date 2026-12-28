import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
const read = (path: string): string => readFileSync(path, "utf8").trim();
const RULE = `\n\n${"=".repeat(72)}\n\n`;
const FONTS = ["Nunito", "JetBrainsMono", "Digits"];

/** The folder of the package a bundled file comes from; null for the app's own files. */
export function packageOf(id: string): string | null {
    return /^\0?(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(id)?.[1] ?? null;
}

function noticeOf(folder: string): string {
    const { name, version, license } = JSON.parse(read(join(folder, "package.json")));
    const texts = readdirSync(folder)
        .filter((file) => /^(licen[cs]e|notice|copyright)/i.test(file))
        .map((file) => read(join(folder, file)));

    // Firebase's packages name the license but come without its text.
    if (texts.length === 0 && license !== "Apache-2.0") {
        throw new Error(`${name} has no license text, so /licenses.txt can't include it`);
    }

    const own = texts.length > 0 ? texts.join("\n\n") : "The text is at the end of this file.";

    return `${name} ${version}\nLicense: ${license}\n\n${own}`;
}

/** /licenses.txt: what others made that is in the app, from the packages that really ended up in the build. */
export function licensesFile(ids: Iterable<string>): string {
    const folders = new Map<string, string>();

    // Only its native side is in the app, which the bundle doesn't show.
    for (const folder of [here("node_modules/@capacitor/android"), ...[...ids].map(packageOf)]) {
        if (folder !== null && existsSync(join(folder, "package.json"))) {
            folders.set(folder.split("/node_modules/").at(-1) ?? basename(folder), folder);
        }
    }

    return `${[
        "Spidrun is made with the work of others. These are their licenses.\nSpidrun's own is at https://github.com/0x7030676e31/spidrun/blob/main/LICENSE",
        ...FONTS.map((font) => read(here(`public/fonts/${font}-OFL.txt`))),
        "The Google and GitHub logos belong to Google LLC and GitHub, Inc. They are only here to mark the buttons and links that lead there. The drawing of the GitHub logo is from Octicons, Copyright (c) GitHub Inc., under the MIT License.",
        `Lucide, for an icon\n\n${read(here("notices/lucide.txt"))}`,
        ...[...folders].sort(([a], [b]) => a.localeCompare(b)).map(([, folder]) => noticeOf(folder)),
        `${read(here("notices/android.txt"))}\n\n${read(here("notices/android-parts.txt"))}`,
        read(here("notices/apache-2.0.txt")),
    ].join(RULE)}\n`;
}
