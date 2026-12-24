import { CHUNK, CHUNKS } from "../learning/plan";

/** A run to beat, from a friend. All of it is in its link, so nothing is looked up or kept anywhere, and it pays nothing. */
export interface Challenge {
    digits: number;
    mode: "ranked" | "mercy";
    /** Whoever sent it, without the @. Empty when they didn't say. */
    by: string;
}

export const LONGEST_NAME = 20;

const LINK = /^(?:https?:\/\/[^/?#]+)?\/beat\/(\d{1,6})(\/no-mercy)?\/?(?:\?([^#]*))?(?:#.*)?$/;

/** A name as it is shown: short, on one line and without anything that hides or turns text. */
export function cleanName(name: string): string {
    const plain = name.replace(/[\p{C}\p{Zl}\p{Zp}\ufffd<>]/gu, "").replace(/^[@\s]+/, "");

    return [...plain].slice(0, LONGEST_NAME).join("").trim();
}

function nameIn(query: string): string {
    const by = query
        .split("&")
        .find((part) => part.startsWith("by="))
        ?.slice("by=".length);

    try {
        return cleanName(decodeURIComponent((by ?? "").replaceAll("+", " ")));
    } catch {
        return "";
    }
}

/** What a link asks for. Anyone can write one, so a number that can't be makes it null. */
export function readChallenge(link: string): Challenge | null {
    const found = LINK.exec(link);
    const digits = Number(found?.[1]);

    if (!found || digits < 1 || digits > CHUNKS * CHUNK) {
        return null;
    }

    return { digits, mode: found[2] ? "mercy" : "ranked", by: nameIn(found[3] ?? "") };
}

/** Where its link points on the website. */
export function challengePath({ digits, mode, by }: Challenge): string {
    const name = cleanName(by);

    return `/beat/${digits}${mode === "mercy" ? "/no-mercy" : ""}${name ? `?by=${encodeURIComponent(name)}` : ""}`;
}

export const whoOf = ({ by }: Challenge): string => (by ? `@${by}` : "A friend");
