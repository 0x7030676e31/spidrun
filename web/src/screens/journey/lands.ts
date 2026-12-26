import { roadFrom, stopsBetween } from "@spidrun/core";

export type LandId =
    | "village"
    | "meadow"
    | "forest"
    | "lake"
    | "autumn"
    | "canyon"
    | "volcano"
    | "snow"
    | "ice"
    | "clouds"
    | "stars";

type Air = "firefly" | "dust" | "leaf" | "ember" | "snow" | "twinkle";

export interface Land {
    id: LandId;
    /** The furthest goal in it. */
    upTo: number;
    name: string;
    /** What moves in its air, and its color. */
    air: readonly [Air, string];
    /** The road, its lower edge, and the marks on it. */
    road: readonly [face: string, edge: string, mark: string];
    /** Over the picture where that is too short. */
    sky: string;
    art: string;
}

const SAND = ["#f2c994", "#b98a55", "#cfa06a"] as const;

/** One long way from a village to the stars. Lands near each other look alike, and each reaches further than the last. */
export const LANDS: readonly Land[] = [
    {
        id: "village",
        upTo: 100,
        name: "The village",
        air: ["firefly", "#ffe08a"],
        road: SAND,
        sky: "#10223d",
        art: new URL("../../assets/lands/village.webp", import.meta.url).href,
    },
    {
        id: "meadow",
        upTo: 200,
        name: "The meadow",
        air: ["firefly", "#ffe9a8"],
        road: SAND,
        sky: "#18253f",
        art: new URL("../../assets/lands/meadow.webp", import.meta.url).href,
    },
    {
        id: "forest",
        upTo: 300,
        name: "The forest",
        air: ["firefly", "#c9f58a"],
        road: SAND,
        sky: "#102139",
        art: new URL("../../assets/lands/forest.webp", import.meta.url).href,
    },
    {
        id: "lake",
        upTo: 500,
        name: "The lakes",
        air: ["firefly", "#a8f0e6"],
        road: SAND,
        sky: "#10223e",
        art: new URL("../../assets/lands/lake.webp", import.meta.url).href,
    },
    {
        id: "autumn",
        upTo: 750,
        name: "Autumn hills",
        air: ["leaf", "#d9793f"],
        road: SAND,
        sky: "#16203f",
        art: new URL("../../assets/lands/autumn.webp", import.meta.url).href,
    },
    {
        id: "canyon",
        upTo: 1000,
        name: "The canyon",
        air: ["dust", "#f0c89b"],
        road: SAND,
        sky: "#15233d",
        art: new URL("../../assets/lands/canyon.webp", import.meta.url).href,
    },
    {
        id: "volcano",
        upTo: 2000,
        name: "The volcano",
        air: ["ember", "#ff9a4d"],
        road: ["#e2b495", "#8d5a49", "#bd8a6d"],
        sky: "#18233e",
        art: new URL("../../assets/lands/volcano.webp", import.meta.url).href,
    },
    {
        id: "snow",
        upTo: 5000,
        name: "The mountains",
        air: ["snow", "#ffffff"],
        road: ["#e9f0f8", "#6f8bab", "#b3c2d5"],
        sky: "#132240",
        art: new URL("../../assets/lands/snow.webp", import.meta.url).href,
    },
    {
        id: "ice",
        upTo: 10_000,
        name: "The ice",
        air: ["snow", "#d8f6ff"],
        road: ["#e6f6fc", "#4f8dad", "#a8cddd"],
        sky: "#0d1f40",
        art: new URL("../../assets/lands/ice.webp", import.meta.url).href,
    },
    {
        id: "clouds",
        upTo: 25_000,
        name: "The clouds",
        air: ["dust", "#d9d2ff"],
        road: ["#f1ebfd", "#9d93c4", "#c3b9e0"],
        sky: "#111c3c",
        art: new URL("../../assets/lands/clouds.webp", import.meta.url).href,
    },
    {
        id: "stars",
        upTo: 100_000,
        name: "The stars",
        air: ["twinkle", "#ffffff"],
        road: ["#d6cbf6", "#7768ad", "#a99bd6"],
        sky: "#15163a",
        art: new URL("../../assets/lands/stars.webp", import.meta.url).href,
    },
];

export const landOf = (goal: number): Land =>
    LANDS.find(({ upTo }) => goal <= upTo) ?? (LANDS.at(-1) as Land);

/** The road to one goal. */
export interface Trip {
    start: number;
    goal: number;
    stops: readonly number[];
    land: Land;
    /** Every other road through the same land goes the other way round. */
    isFlipped: boolean;
}

export function tripTo(goal: number, reached: readonly number[]): Trip {
    const start = roadFrom(goal, reached);
    const land = landOf(goal);
    const before = reached.filter((at) => at < goal && landOf(at) === land);

    return { start, goal, stops: stopsBetween(start, goal), land, isFlipped: before.length % 2 === 1 };
}

export const sameTrip = (a: Trip, b: Trip): boolean =>
    a.goal === b.goal && a.start === b.start && a.isFlipped === b.isFlipped;
