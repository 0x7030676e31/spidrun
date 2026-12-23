import { packRun, type Run } from "@spidrun/core";

/** A document holds up to 1 MiB. The rest is room for runs another device adds at the same time. */
const FULL = 700 * 1024;
/** The most that is sent at once. */
const LOAD = 100 * 1024;

export interface Part {
    name: string;
    runs: Run[];
    /** The document's size once these are in it. */
    size: number;
}

/** What one run adds to its document. */
export function sizeOfRun(run: Run): number {
    return run.id.length + packRun(run).length + 2;
}

/** Splits runs over the documents of their months: "2026-12", then "2026-12-2" and on once that is full. */
export function partsFor(runs: readonly Run[], sizes: Readonly<Record<string, number>>): Part[] {
    const full = { ...sizes };
    const loads = new Map<string, { part: Part; bytes: number }>();
    const parts: Part[] = [];

    for (const run of runs) {
        const bytes = sizeOfRun(run);
        const name = roomIn(run.day.slice(0, 7), full);
        const size = (full[name] ?? 0) + bytes;
        const load = loads.get(name);
        full[name] = size;

        if (load && load.bytes + bytes <= LOAD) {
            load.part.runs.push(run);
            load.part.size = size;
            load.bytes += bytes;
        } else {
            const part = { name, runs: [run], size };
            loads.set(name, { part, bytes });
            parts.push(part);
        }
    }

    return parts;
}

function roomIn(month: string, sizes: Readonly<Record<string, number>>): string {
    let name = month;

    for (let n = 2; (sizes[name] ?? 0) >= FULL; n++) {
        name = `${month}-${n}`;
    }

    return name;
}
