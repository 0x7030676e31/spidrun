import type { ItemFor, ItemId } from "@spidrun/core";

/** The pictures repeat downwards and are dark in both themes. */
const PATH_LOOKS: Record<ItemFor<"path">, { file: string; color: string }> = {
    "path-meadow": {
        file: new URL("../../assets/shop/path-meadow.webp", import.meta.url).href,
        color: "#203e36",
    },
    "path-beach": {
        file: new URL("../../assets/shop/path-beach.webp", import.meta.url).href,
        color: "#243e48",
    },
    "path-city": {
        file: new URL("../../assets/shop/path-city.webp", import.meta.url).href,
        color: "#202c42",
    },
    "path-space": {
        file: new URL("../../assets/shop/path-space.webp", import.meta.url).href,
        color: "#191f38",
    },
    "path-autumn": {
        file: new URL("../../assets/shop/path-autumn.webp", import.meta.url).href,
        color: "#322329",
    },
    "path-snow": {
        file: new URL("../../assets/shop/path-snow.webp", import.meta.url).href,
        color: "#1d3046",
    },
    "path-desert": {
        file: new URL("../../assets/shop/path-desert.webp", import.meta.url).href,
        color: "#332936",
    },
    "path-volcano": {
        file: new URL("../../assets/shop/path-volcano.webp", import.meta.url).href,
        color: "#291e25",
    },
};

const LOOKS: ReadonlyMap<string | null, { file: string; color: string }> = new Map(
    Object.entries(PATH_LOOKS),
);

/** Style properties for what is behind the path. */
export function sceneryOf(id: ItemId | null): Record<string, string> {
    const look = LOOKS.get(id);

    return look ? { "--scenery": `url(${look.file})`, "background-color": look.color } : {};
}
