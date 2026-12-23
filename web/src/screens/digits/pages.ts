import { CHUNK, chunkSpan, type Plans, planFor, type Span, sectionsOf, sizeOf } from "@spidrun/core";

/** How the digits are set apart: so many at a time, or the way the player learns them. */
export type View = "5" | "10" | "mine";

/** Digits on a page. */
export const PAGE = 1000;
const LINE = 20;

export const pageOf = (position: number): number => Math.floor((position - 1) / PAGE);

export function chunksOn(page: number): number[] {
    return Array.from({ length: PAGE / CHUNK }, (_, i) => page * (PAGE / CHUNK) + i + 1);
}

/** The lines of a chunk, each a list of groups. The player's own have a line for each section. */
export function linesOf(chunk: number, view: View, plans: Plans): Span[][] {
    if (view === "mine") {
        return sectionsOf(planFor(plans, chunk), chunk);
    }

    const size = Number(view);
    const [first] = chunkSpan(chunk);

    return Array.from({ length: CHUNK / LINE }, (_, line) =>
        Array.from({ length: LINE / size }, (_, group): Span => {
            const from = first + line * LINE + group * size;

            return [from, from + size - 1];
        }),
    );
}

/** What a digit and the gap between two groups take, in em. */
const DIGIT = 0.602;
export const GAP = 0.6;

/** How wide the longest of these lines is, in em, so the digits can be as large as the page lets them. */
export function widthOf(lines: readonly (readonly Span[])[]): number {
    return Math.max(
        ...lines.map(
            (groups) =>
                DIGIT * groups.reduce((sum, group) => sum + sizeOf(group), 0) + GAP * (groups.length - 1),
        ),
    );
}

export type Mark = "here" | "found";

/** Cuts a group where its marks change. */
export function pieces([from, to]: Span, markAt: (position: number) => Mark | undefined) {
    const cut: { span: Span; mark: Mark | undefined }[] = [];

    for (let position = from; position <= to; position++) {
        const mark = markAt(position);
        const last = cut.at(-1);

        if (last && last.mark === mark) {
            last.span = [last.span[0], position];
        } else {
            cut.push({ span: [position, position], mark });
        }
    }

    return cut;
}
