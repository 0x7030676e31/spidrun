import { Share } from "@capacitor/share";

import { log } from "./log";
import { Files } from "./phoneFiles";
import { isNative } from "./platform";

/** `closed` is the player's own choice. */
export type Handed = "sent" | "copied" | "saved" | "closed" | "failed";

const NAME = "spidrun.png";

const isClosed = (error: unknown): boolean =>
    error instanceof Error && (error.name === "AbortError" || /cancel/i.test(error.message));

/** Whether there is a share menu. A computer mostly has none, and then the text is copied. */
export const hasShareMenu = (): boolean => isNative() || typeof navigator.share === "function";

function failed(what: string, error: unknown): Handed {
    if (isClosed(error)) {
        return "closed";
    }

    log("share", () => `${what} did not work: ${error}`);
    return "failed";
}

/** The picture's own bytes, without the `data:` in front. */
function toBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

/** A picture with its text through the share menu. Where that takes no pictures only the text is sent, or copied. */
export async function sharePicture(
    draw: () => Promise<Blob>,
    text: string,
    url: string | null,
): Promise<Handed> {
    const words = url ? `${text} ${url}` : text;

    try {
        if (isNative()) {
            const { uri } = await Files.keep({ name: NAME, data: await toBase64(await draw()) });
            await Share.share({ text: words, files: [uri] });
            return "sent";
        }

        if (!hasShareMenu()) {
            await navigator.clipboard.writeText(words);
            return "copied";
        }

        const files = [new File([await draw()], NAME, { type: "image/png" })];
        await navigator.share(navigator.canShare?.({ files }) ? { files, text: words } : { text: words });
        return "sent";
    } catch (error) {
        return failed("sharing", error);
    }
}

/** For a computer without a share menu: the picture itself, to paste anywhere. */
export async function copyPicture(draw: () => Promise<Blob>): Promise<Handed> {
    try {
        // Safari only allows it with the picture still on its way.
        await navigator.clipboard.write([new ClipboardItem({ "image/png": draw() })]);
        return "copied";
    } catch (error) {
        return failed("copying the picture", error);
    }
}

/** To the phone's gallery, or the browser's downloads. */
export async function savePicture(draw: () => Promise<Blob>): Promise<Handed> {
    try {
        const picture = await draw();

        if (isNative()) {
            await Files.savePicture({ data: await toBase64(picture) });
        } else {
            download(NAME, picture);
        }

        return "saved";
    } catch (error) {
        return failed("saving the picture", error);
    }
}

/** A text file where the player wants it: the phone asks, a browser puts it with its downloads. */
export async function saveText(name: string, text: string): Promise<Handed> {
    try {
        if (isNative()) {
            await Files.saveText({ name, text });
        } else {
            download(name, new Blob([text], { type: "application/json" }));
        }

        return "saved";
    } catch (error) {
        return failed("saving the file", error);
    }
}

function download(name: string, blob: Blob): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    // Some browsers only read it a moment later.
    setTimeout(() => URL.revokeObjectURL(url), 4000);
}
