import { Share } from "@capacitor/share";

import { isNative } from "./platform";

/** `closed` is the player's own choice. */
export type Shared = "sent" | "copied" | "closed" | "failed";

const isClosed = (error: unknown): boolean =>
    error instanceof Error && (error.name === "AbortError" || /cancel/i.test(error.message));

/** Whether there is a share menu. A computer mostly has none, and then the link is copied. */
export const hasShareMenu = (): boolean => isNative() || typeof navigator.share === "function";

/** Has to be called right in a press, or the browser refuses. */
export async function shareLink(text: string, url: string): Promise<Shared> {
    try {
        if (isNative()) {
            await Share.share({ text, url });
            return "sent";
        }

        if (hasShareMenu()) {
            await navigator.share({ text, url });
            return "sent";
        }

        await navigator.clipboard.writeText(`${text} ${url}`);
        return "copied";
    } catch (error) {
        if (isClosed(error)) {
            return "closed";
        }

        console.warn("could not share", error);
        return "failed";
    }
}
