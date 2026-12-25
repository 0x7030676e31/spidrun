import type { ItemId } from "@spidrun/core";

import { DIGIT_LOOKS } from "./digitLooks";

const LOOKS: ReadonlyMap<string | null, readonly string[]> = new Map(Object.entries(DIGIT_LOOKS));

/** Digits as drawings from the shop, next to each other in rooms 60 wide and 84 high. */
export function Glyphs(props: { look: ItemId; digits: string }) {
    const art = () =>
        [...props.digits]
            .map(
                (digit, i) =>
                    `<g transform="translate(${60 * i} 0)">${LOOKS.get(props.look)?.[Number(digit)] ?? ""}</g>`,
            )
            .join("");

    return <svg viewBox={`0 0 ${60 * props.digits.length} 84`} aria-hidden="true" innerHTML={art()} />;
}
