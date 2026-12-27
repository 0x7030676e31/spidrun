import type { ItemFor, ItemId } from "@spidrun/core";

interface KeyLook {
    /** One for every key, or ten: nine from the top left, then the zero. */
    faces: readonly string[];
    edges: readonly string[];
    ink: string;
    /** The key that checks what was typed. It stands out, with the same ink as the others. */
    check: string;
    /** The way through a group, drawn on the keys, and a digit on it. */
    guide: string;
    guideInk: string;
}

const rows = (top: string, middle: string, bottom: string, zero: string): readonly string[] => [
    ...[top, middle, bottom].flatMap((color) => [color, color, color]),
    zero,
];

/** Slate is what the app has without any. */
const KEYS: Record<Exclude<ItemFor<"keys">, "keys-slate">, KeyLook> = {
    "keys-ocean": {
        faces: ["#1f6f9f"],
        edges: ["#134a6b"],
        ink: "#eaf7ff",
        check: "#3b91c4",
        guide: "#ffb63b",
        guideInk: "#1a1207",
    },
    "keys-berry": {
        faces: ["#a23a72"],
        edges: ["#6d224a"],
        ink: "#ffeef6",
        check: "#c9558f",
        guide: "#ffcf4a",
        guideInk: "#1a1207",
    },
    "keys-gold": {
        faces: ["#f0b01c"],
        edges: ["#a86f00"],
        ink: "#3b2600",
        check: "#c18609",
        guide: "#7d3c00",
        guideInk: "#fff6d6",
    },
    "keys-night": {
        faces: ["#26334f"],
        edges: ["#131c32"],
        ink: "#edf3ff",
        check: "#4d6296",
        guide: "#c2b5ff",
        guideInk: "#232039",
    },
    "keys-sunset": {
        faces: rows("#ffda65", "#ffae65", "#fa8da9", "#ed91bd"),
        edges: rows("#be902b", "#bd6c39", "#b94c71", "#ad5484"),
        ink: "#302030",
        check: "#c96b9b",
        guide: "#44305f",
        guideInk: "#ffffff",
    },
    "keys-mint": {
        faces: ["#a9edc8"],
        edges: ["#52a784"],
        ink: "#143c31",
        check: "#66b893",
        guide: "#205943",
        guideInk: "#ffffff",
    },
    "keys-lavender": {
        faces: ["#d5c3f5"],
        edges: ["#9b7dc4"],
        ink: "#342448",
        check: "#ab91d2",
        guide: "#604080",
        guideInk: "#ffffff",
    },
    "keys-ice": {
        faces: rows("#e1faff", "#bdebf4", "#8dd0e2", "#64b5cf"),
        edges: rows("#9fcbd5", "#7ab6c6", "#5196af", "#377c99"),
        ink: "#123343",
        check: "#4a97b4",
        guide: "#16465d",
        guideInk: "#ffffff",
    },
    "keys-lava": {
        faces: rows("#8b4b42", "#af4b30", "#cc4c13", "#cf4100"),
        edges: rows("#532f32", "#713222", "#8a300c", "#993200"),
        ink: "#ffffff",
        check: "#e85d16",
        guide: "#ffcf75",
        guideInk: "#42220e",
    },
    "keys-rainbow": {
        faces: [
            "#ff9396",
            "#ffb572",
            "#ffe274",
            "#bddd79",
            "#7bdbb3",
            "#7ad7e7",
            "#8ebcff",
            "#bba5f3",
            "#e9a1df",
            "#f4afbd",
        ],
        edges: [
            "#bc5360",
            "#bb773e",
            "#b69a37",
            "#7d9d43",
            "#409779",
            "#3e94a5",
            "#547eb9",
            "#8067b1",
            "#a966a1",
            "#ae6c7d",
        ],
        ink: "#25263b",
        check: "#d08699",
        guide: "#363053",
        guideInk: "#ffffff",
    },
};

const LOOKS: ReadonlyMap<string | null, KeyLook> = new Map(Object.entries(KEYS));

const facesAt = ({ faces, edges }: KeyLook, i: number): Record<string, string | undefined> => ({
    "--key": faces[i] ?? faces.at(-1),
    "--key-edge": edges[i] ?? edges.at(-1),
});

/** Style properties for whatever has keys in it. */
export function keyColors(id: ItemId | null): Record<string, string | undefined> {
    const look = LOOKS.get(id);

    return look
        ? {
              ...facesAt(look, 0),
              "--key-ink": look.ink,
              "--check": look.check,
              "--check-edge": `color-mix(in srgb, ${look.check} 66%, #000)`,
              "--guide": look.guide,
              "--guide-on": look.guideInk,
          }
        : {};
}

/** Style properties for the key in place `i`, for a keypad whose keys aren't all alike. */
export function oneKey(id: ItemId | null, i: number): Record<string, string | undefined> {
    const look = LOOKS.get(id);

    return look && look.faces.length > 1 ? facesAt(look, i) : {};
}
