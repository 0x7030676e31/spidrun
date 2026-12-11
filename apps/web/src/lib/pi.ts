import { createPiDigits, type PiDigits } from "@spidrun/core";
import piUrl from "@spidrun/core/data/pi-100k.txt?url";

let cached: Promise<PiDigits> | null = null;

async function fetchPi(): Promise<PiDigits> {
    const response = await fetch(piUrl);

    if (!response.ok) {
        throw new Error(`could not load the digits of pi: HTTP ${response.status}`);
    }

    return createPiDigits((await response.text()).trim());
}

/** Fetched once per page; a failed fetch is retried on the next call. */
export function loadPi(): Promise<PiDigits> {
    if (cached === null) {
        cached = fetchPi().catch((error: unknown) => {
            cached = null;
            throw error;
        });
    }

    return cached;
}
