import type { Activity, Mode, Run } from "@spidrun/core";

import { rememberAs } from "./remember";

/** Everything that is explained before it is played for the first time, in the order it is listed. */
export const INTROS = [
    "learn",
    "pass",
    "checkpoint",
    "ranked",
    "mercy",
    "free",
    "review",
    "sequence",
] as const;
export type IntroId = (typeof INTROS)[number];

const isIntro = (id: unknown): id is IntroId => (INTROS as readonly unknown[]).includes(id);

/** Those this device has shown. */
const [met, setMet] = rememberAs<readonly IntroId[]>("intros", [], (kept) =>
    Array.isArray(kept) ? kept.filter(isIntro) : null,
);

export function meet(id: IntroId): void {
    setMet([...new Set([...met(), id])]);
}

const modeOf = (id: IntroId): Mode => (id === "free" ? "practice" : id);

/** What to explain before an activity, unless it was explained or played before. */
export function introFor({ mode }: Activity, runs: readonly Run[]): IntroId | null {
    if (!isIntro(mode) || met().includes(mode)) {
        return null;
    }

    return runs.some((run) => run.mode === modeOf(mode)) ? null : mode;
}
