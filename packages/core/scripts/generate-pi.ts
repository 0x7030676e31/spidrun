import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { computePiDigits } from "../src/pi/compute";

const DIGITS = 100_000;
const OUT = fileURLToPath(new URL("../data/pi-100k.txt", import.meta.url));

const started = performance.now();
const machin = computePiDigits(DIGITS, "machin");
console.log(`machin done in ${Math.round(performance.now() - started)} ms`);

const stormer = computePiDigits(DIGITS, "stormer");
console.log(`stormer done in ${Math.round(performance.now() - started)} ms`);

if (machin !== stormer || machin.length !== DIGITS) {
    console.error("formulas disagree, refusing to write the file");
    process.exit(1);
}

writeFileSync(OUT, machin);
console.log(`wrote ${DIGITS} digits to ${OUT}`);
