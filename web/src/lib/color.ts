export type Rgb = readonly [number, number, number];

export const WHITE: Rgb = [255, 255, 255];

/** From `#rrggbb`. */
export const rgbOf = (hex: string): Rgb => [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
];

/** Whether dark words are easier to read on it. */
export const isLight = ([red, green, blue]: Rgb): boolean => red + green + blue > 380;

/** `k` of the way from `a` to `b`. */
export const blend = (a: Rgb, b: Rgb, k: number): Rgb => [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
];

export const css = (rgb: Rgb, alpha = 1): string => `rgb(${rgb.map(Math.round).join(" ")} / ${alpha})`;

export const hexOf = (rgb: Rgb): string =>
    `#${rgb.map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;
