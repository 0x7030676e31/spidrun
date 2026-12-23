import { KEYS, keyCenter, movesOf, PAD, stopsOf } from "../src/lib/keypadPath";
import { type RhoMood, rhoArt } from "../src/ui/rhoArt";

/** Every figure is decoration: the text next to it says the same. */
export function rho(mood: RhoMood): string {
    return `<svg class="rho" viewBox="0 0 120 120" aria-hidden="true" data-mood="${mood}">${rhoArt(mood)}</svg>`;
}

/** A small keypad with the path of `digits` on it: a ring on the first key, a full dot on the last. */
export function pathFigure(digits: string): string {
    const stops = stopsOf(digits);
    const moves = movesOf(stops);
    const first = stops[0];
    const last = stops.at(-1);

    if (first === undefined || last === undefined) {
        return "";
    }

    const keys = KEYS.map((digit) => {
        const { x, y } = keyCenter(digit);
        const used = digits.includes(digit) ? " data-used" : "";

        return `<rect${used} x="${x - PAD.key / 2}" y="${y - PAD.keyHeight / 2}" width="${PAD.key}" height="${PAD.keyHeight}" rx="16"/>`;
    }).join("");
    const lines = moves
        .map((d, i) => `<path d="${d}" opacity="${(0.4 + (0.6 * (i + 1)) / moves.length).toFixed(2)}"/>`)
        .join("");
    const labels = KEYS.map((digit) => {
        const { x, y } = keyCenter(digit);
        const on = digit === last.digit ? ' class="on"' : "";

        return `<text${on} x="${x}" y="${y}" dy="0.36em">${digit}</text>`;
    }).join("");
    const repeats = stops
        .filter((stop) => stop.times > 1)
        .map(
            (stop) =>
                `<g class="times" transform="translate(${stop.x + 26} ${stop.y - 23})"><circle r="15"/><text dy="0.36em">×${stop.times}</text></g>`,
        )
        .join("");

    return `<svg class="path" viewBox="-4 -4 ${PAD.width + 8} ${PAD.height + 8}" aria-hidden="true"><g class="keys">${keys}</g><g class="way">${lines}</g><circle class="first" cx="${first.x}" cy="${first.y}" r="${PAD.dot + 4}"/><circle class="last" cx="${last.x}" cy="${last.y}" r="${PAD.dot}"/><g class="labels">${labels}</g>${repeats}</svg>`;
}

const HEART =
    '<svg viewBox="0 0 28 26" aria-hidden="true"><path d="M14 25C5 18.5 1 14 1 8.5 1 4.5 4 1.5 7.7 1.5c2.6 0 5 1.4 6.3 3.8 1.3-2.4 3.7-3.8 6.3-3.8C24 1.5 27 4.5 27 8.5 27 14 23 18.5 14 25z" fill="currentColor"/></svg>';

/** A streak's flame, gray for a day still to come. */
export function flame(lit: boolean): string {
    const [out, core] = lit ? ["#ff9600", "#ffd43b"] : ["var(--lock)", "var(--lock-ink)"];

    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.2 1.5C13.5 5 15.7 6.8 17.5 8.9 19.3 11 20.6 12.9 20.6 15.3A8.6 8.6 0 0 1 3.4 15.3C3.4 12.3 4.6 10 6.2 8 7.2 9.6 8 10.3 9.2 10.5 8.8 6.8 10.3 3.7 13.2 1.5Z" fill="${out}"/><path d="M12.3 11.8C12.8 13.7 16.2 14.7 16.2 17.6A4.2 4.2 0 0 1 7.8 17.6C7.8 15.2 10.6 14.3 12.3 11.8Z" fill="${core}"/></svg>`;
}

/** A week with its first `lit` days done. */
export function weekFigure(lit: number): string {
    const days = ["M", "T", "W", "T", "F", "S", "S"].map((day, i) => `<span>${flame(i < lit)}${day}</span>`);

    return `<div class="week" aria-hidden="true">${days.join("")}</div>`;
}

/** A run that has reached digit 50 with two lives left. */
export function runFigure(pi: string): string {
    return `<div class="run" aria-hidden="true"><span class="hearts">${HEART}${HEART}${HEART}</span><span class="reached">50</span><span class="line">${pi.slice(40, 45)} ${pi.slice(45, 50)}</span></div>`;
}

const INK = "#35241d";
const FUR = "#edab5c";

const faceEye = (x: number): string =>
    `<ellipse cx="${x}" cy="71" rx="10" ry="11" fill="${INK}"/><circle cx="${x + 3}" cy="67.2" r="3.2" fill="#fff5df"/>`;

const faceEar = (x: number): string =>
    `<circle cx="${x}" cy="13" r="21" fill="#bc733d"/><circle cx="${x}" cy="10" r="20.5" fill="#f3b565"/><circle cx="${x}" cy="10" r="11.3" fill="#f3a18a"/>`;

/** The Android app's icon: Rho's face, right up to the edge. */
export const APP_ICON = `<svg class="app-icon" viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" fill="${FUR}"/>${faceEar(17)}${faceEar(103)}<path d="M-6 40Q60 13 126 40V66Q60 41 -6 66Z" fill="#328a10" transform="translate(0 4.5)"/><path d="M-6 40Q60 13 126 40V66Q60 41 -6 66Z" fill="#58cc02"/><path d="M-5.5 -4Q-1 -5 5.5 -4M-2.7 -4.3L-3.4 4M2.8 -4.3V2.4Q2.8 4 4.3 3.7" transform="translate(60 41) scale(2.25)" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M-8 104C4 92 18 80 36 81C47 82 53 89 60 89C67 89 73 82 84 81C102 80 116 92 128 104V150H-8Z" fill="#ffe4b9"/><path d="M52.5 84.5Q60 82 67.5 84.5L62.5 90.5Q60 92.5 57.5 90.5Z" fill="${INK}"/>${faceEye(33)}${faceEye(87)}<path d="M48.5 97.5Q60 109 71.5 97" fill="none" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/></svg>`;

/** A chunk of 100 digits: four sections of five groups, `done` groups of them learned. */
export function chunkFigure(done: number): string {
    const sections = [0, 1, 2, 3].map((section) => {
        const groups = [0, 1, 2, 3, 4].map(
            (group) => `<i${section * 5 + group < done ? " data-done" : ""}></i>`,
        );

        return `<span>${groups.join("")}</span>`;
    });

    return `<div class="chunk" aria-hidden="true">${sections.join("")}</div>`;
}
