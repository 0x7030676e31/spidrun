import type { Run } from "@spidrun/core";
import { createSignal } from "solid-js";

import { log } from "../lib/log";
import { remember, rememberAs } from "../lib/remember";
import { type CanRemind, outside } from "./plugin";

/** Kept on this device only: Android asks for each one, and two phones shouldn't both ring. */
export const [remindsDaily, setRemindsDaily] = remember("remind-daily", false);
export const [remindsStreak, setRemindsStreak] = remember("remind-streak", false);
/** "18:30". Empty until the player picks one, and then it is the time they mostly play at. */
const [picked, setPicked] = rememberAs("remind-at", "", (kept) =>
    typeof kept === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(kept) ? kept : null,
);
/** The question was answered, or the settings were used. */
export const [remindersMet, setRemindersMet] = remember("remind-met", false);
export const setRemindAt = setPicked;

const EVENING = 18 * 60;
const HALF_HOUR = 30;
/** Whoever plays at night can still pick it, but isn't rung awake without having asked for that. */
const [EARLIEST, LATEST] = [8 * 60, 21 * 60];
/** Fewer than this say little about a habit. */
const ENOUGH = 3;

/** The middle of the last days' first runs, to the half hour before it. */
export function usualTime(runs: readonly Run[]): string {
    const firsts = new Map<string, number>();

    for (const { day, at } of runs) {
        firsts.set(day, Math.min(firsts.get(day) ?? at, at));
    }

    const minutes = [...firsts.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-14)
        .map(([, at]) => new Date(at).getHours() * 60 + new Date(at).getMinutes())
        .sort((a, b) => a - b);
    const middle = minutes.length < ENOUGH ? EVENING : (minutes[Math.floor(minutes.length / 2)] ?? EVENING);
    const at = Math.min(LATEST, Math.max(EARLIEST, Math.floor(middle / HALF_HOUR) * HALF_HOUR));

    return `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
}

export const remindAt = (runs: readonly Run[]): string => picked() || usualTime(runs);

const [canRemind, setCanRemind] = createSignal<CanRemind>("ask");

export { canRemind };

/** Android's answer can change while the app is away. */
export async function lookAtPermission(): Promise<void> {
    const answer = await outside()?.canRemind();

    if (answer) {
        setCanRemind(answer.can);
    }
}

/** Asks Android if it still can be asked. True when it lets the app remind. */
export async function mayRemind(): Promise<boolean> {
    const answer = await outside()?.askToRemind();
    setCanRemind(answer?.can ?? "no");
    log("phone", () => `reminders: ${canRemind()}`);

    return canRemind() === "yes";
}
