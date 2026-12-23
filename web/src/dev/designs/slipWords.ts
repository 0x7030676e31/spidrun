import { CHUNK, chunkOf, type PiDigits } from "@spidrun/core";

import type { Outcome } from "../../account/account";
import { count } from "../../lib/format";
import type { PageWords } from "../../screens/result/endings";

/** A perfect pass that slipped, on a page of its own. */
export function slipWords({ session }: Outcome, pi: PiDigits): PageWords {
    const position = session.reached + 1;

    return {
        title: `${position - session.from} of ${CHUNK}`,
        text: `Digit ${count(position)} is ${pi.at(position)}.`,
        actions: [
            { label: "Try again", activity: { mode: "pass", chunk: chunkOf(session.from) } },
            { label: "Practice this group", activity: { mode: "mend", position } },
            { label: "Not now" },
        ],
    };
}
