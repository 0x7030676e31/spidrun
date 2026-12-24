import { type Challenge, cleanName, readChallenge, type Session } from "@spidrun/core";

import { rememberAs } from "./remember";

/** A friend's challenge that waits until it is beaten. */
export interface Dare extends Challenge {
    /** The run it was taken on with. */
    run: string | null;
}

function readDare(kept: unknown): Dare | null {
    if (typeof kept !== "object" || kept === null) {
        return null;
    }

    const { digits, mode, by, run }: Partial<Record<keyof Dare, unknown>> = kept;
    const known = readChallenge(`/beat/${digits}`);

    return known && (mode === "ranked" || mode === "mercy")
        ? {
              digits: known.digits,
              mode,
              by: typeof by === "string" ? cleanName(by) : "",
              run: typeof run === "string" ? run : null,
          }
        : null;
}

/** Only on this device. It is about a link that was opened here, and nothing is paid for it. */
export const rememberDare = () => rememberAs<Dare | null>("dare", null, readDare);

/** The challenge a finished run was about: the one it was started for, or one it beat along the way. */
export function dareFor(dare: Dare | null, { id, mode, reached }: Session): Dare | null {
    return dare && dare.mode === mode && (dare.run === id || reached > dare.digits) ? dare : null;
}

/** The name on a player's own links, as they typed it. */
export const rememberName = () =>
    rememberAs("name", "", (kept) => (typeof kept === "string" ? cleanName(kept) : null));
