import type { Tier } from "@spidrun/core";

/** What has light and circles of digits around it: a chest, or something that was earned by playing. */
export type Lit = Tier | "earned";

/** The light around a chest: its own color, how it shines, the dark behind it, and what lights it from inside. */
export const CHEST_LIGHT: Record<Lit, { color: string; shine: string; night: string; inside: string }> = {
    plain: { color: "#e07a3a", shine: "#ffcc7b", night: "#35130a", inside: "#ffb446" },
    silver: { color: "#6f9fb8", shine: "#eef9ff", night: "#10161b", inside: "#cfeaf5" },
    gold: { color: "#e39c00", shine: "#fff0a8", night: "#35130a", inside: "#ffbe46" },
    prism: { color: "#7b4fe0", shine: "#d9f7ff", night: "#10161b", inside: "#cdb0ff" },
    crown: { color: "#d63e58", shine: "#ffe27a", night: "#35130a", inside: "#ffb84a" },
    earned: { color: "#1b8fc9", shine: "#d4f2ff", night: "#07202f", inside: "#bfeaff" },
};
