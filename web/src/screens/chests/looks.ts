import type { Tier } from "@spidrun/core";

/** The light around a chest: its own color, how it shines, and the dark behind it. */
export const CHEST_LIGHT: Record<Tier, { color: string; shine: string; night: string }> = {
    plain: { color: "#e07a3a", shine: "#ffcc7b", night: "#35130a" },
    silver: { color: "#6f9fb8", shine: "#eef9ff", night: "#10161b" },
    gold: { color: "#e39c00", shine: "#fff0a8", night: "#35130a" },
    prism: { color: "#7b4fe0", shine: "#d9f7ff", night: "#10161b" },
    crown: { color: "#d63e58", shine: "#ffe27a", night: "#35130a" },
};
