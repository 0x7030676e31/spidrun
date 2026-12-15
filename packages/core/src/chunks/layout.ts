import { type BreaksSetting, CHUNK_SIZE, chunkRange, type DigitRange } from "./chunks";

/** Offsets inside a chunk: a group starts after each break, a section after each section break. */
export interface ChunkLayout {
    breaks: number[];
    sections: number[];
}

export class LayoutError extends Error {
    override name = "LayoutError";
}

/** Plain-text layout: spaces start a new group, newlines start a new section. Only spacing may differ. */
export function parseChunkLayout(text: string, chunkDigits: string): ChunkLayout {
    const tokens = text.trim().split(/(\s+)/);
    const breaks: number[] = [];
    const sections: number[] = [];
    let digits = "";

    for (const token of tokens) {
        if (/^\s+$/.test(token)) {
            breaks.push(digits.length);

            if (token.includes("\n")) {
                sections.push(digits.length);
            }
        } else if (/^\d*$/.test(token)) {
            digits += token;
        } else {
            throw new LayoutError("only digits, spaces and newlines are allowed");
        }
    }

    if (digits !== chunkDigits) {
        throw new LayoutError("the digits must be exactly this chunk's digits");
    }

    return { breaks, sections };
}

export function formatChunkLayout(chunkDigits: string, layout: ChunkLayout): string {
    const edges = [0, ...layout.breaks, chunkDigits.length];
    let text = "";

    for (let i = 1; i < edges.length; i++) {
        const start = edges[i - 1] ?? 0;
        text += chunkDigits.slice(start, edges[i]);

        if (i < edges.length - 1) {
            text += layout.sections.includes(edges[i] ?? -1) ? "\n" : " ";
        }
    }

    return text;
}

export function sectionsOf(n: number, layout: ChunkLayout): DigitRange[] {
    const { from } = chunkRange(n);
    const edges = [0, ...layout.sections, CHUNK_SIZE];

    return edges.slice(1).map((end, i) => ({ from: from + (edges[i] ?? 0), to: from + end - 1 }));
}

/** Only a change to the groups moves `changedAt`; re-arranging sections keeps mastery. */
export function updateBreaksSetting(
    previous: BreaksSetting | undefined,
    layout: ChunkLayout,
    now: number,
): BreaksSetting {
    const sameGroups =
        previous !== undefined &&
        previous.breaks.length === layout.breaks.length &&
        previous.breaks.every((b, i) => b === layout.breaks[i]);

    return { ...layout, changedAt: sameGroups ? previous.changedAt : now };
}

export function sectionForGroup(
    sections: readonly DigitRange[],
    group: DigitRange | undefined,
): DigitRange | undefined {
    return group && sections.find((s) => s.from <= group.from && s.to >= group.to);
}
