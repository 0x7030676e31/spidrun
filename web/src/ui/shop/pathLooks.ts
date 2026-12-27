import type { ItemFor, ItemId } from "@spidrun/core";

interface PathLook {
    night: string;
    nightGround: string;
    day: string;
    dayGround: string;
    /** From where down the small view shows the left and the right edge, in the picture's own units. */
    view: readonly [left: number, right: number];
}

/** What stands beside the path in the dark and in the light, without the ground. It repeats downwards. */
const PATH_LOOKS: Record<ItemFor<"path">, PathLook> = {
    "path-meadow": {
        night: new URL("../../assets/shop/path-meadow.svg", import.meta.url).href,
        nightGround: "#1a3d36",
        day: new URL("../../assets/shop/path-meadow-light.svg", import.meta.url).href,
        dayGround: "#dcefcf",
        view: [330, 227],
    },
    "path-beach": {
        night: new URL("../../assets/shop/path-beach.svg", import.meta.url).href,
        nightGround: "#1d424c",
        day: new URL("../../assets/shop/path-beach-light.svg", import.meta.url).href,
        dayGround: "#d2ecee",
        view: [320, 500],
    },
    "path-city": {
        night: new URL("../../assets/shop/path-city.svg", import.meta.url).href,
        nightGround: "#1b273f",
        day: new URL("../../assets/shop/path-city-light.svg", import.meta.url).href,
        dayGround: "#dfe7f4",
        view: [370, 170],
    },
    "path-space": {
        night: new URL("../../assets/shop/path-space.svg", import.meta.url).href,
        nightGround: "#141b36",
        day: new URL("../../assets/shop/path-space-light.svg", import.meta.url).href,
        dayGround: "#e7e2f8",
        view: [250, 480],
    },
    "path-autumn": {
        night: new URL("../../assets/shop/path-autumn.svg", import.meta.url).href,
        nightGround: "#322329",
        day: new URL("../../assets/shop/path-autumn-light.svg", import.meta.url).href,
        dayGround: "#fbeadb",
        view: [110, 515],
    },
    "path-snow": {
        night: new URL("../../assets/shop/path-snow.svg", import.meta.url).href,
        nightGround: "#1d3046",
        day: new URL("../../assets/shop/path-snow-light.svg", import.meta.url).href,
        dayGround: "#d5e6f2",
        view: [95, 510],
    },
    "path-desert": {
        night: new URL("../../assets/shop/path-desert.svg", import.meta.url).href,
        nightGround: "#332936",
        day: new URL("../../assets/shop/path-desert-light.svg", import.meta.url).href,
        dayGround: "#fae5d0",
        view: [110, 520],
    },
    "path-volcano": {
        night: new URL("../../assets/shop/path-volcano.svg", import.meta.url).href,
        nightGround: "#291e25",
        day: new URL("../../assets/shop/path-volcano-light.svg", import.meta.url).href,
        dayGround: "#f4e3df",
        view: [260, 920],
    },
};

const LOOKS: ReadonlyMap<string | null, PathLook> = new Map(Object.entries(PATH_LOOKS));

/** How much of a picture's height is out of sight in the small view: 1720, less the 287 it shows. */
const HIDDEN = 1433;
const down = (from: number): string => `${((from / HIDDEN) * 100).toFixed(1)}%`;

/** Style properties for what is behind the path, for the mixin `scenery`. */
export function sceneryOf(id: ItemId | null): Record<string, string> {
    const look = LOOKS.get(id);

    return look
        ? {
              "--night": `url("${look.night}")`,
              "--night-ground": look.nightGround,
              "--day": `url("${look.day}")`,
              "--day-ground": look.dayGround,
              "--view-left": down(look.view[0]),
              "--view-right": down(look.view[1]),
          }
        : {};
}
