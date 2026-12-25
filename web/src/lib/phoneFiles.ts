import { registerPlugin } from "@capacitor/core";

/** The Android app's own way to files, in `FilesPlugin.kt`. Pictures are PNG, in base64. */
interface FilesPlugin {
    /** Puts it where it can be shared from until the next one. */
    keep(file: { name: string; data: string }): Promise<{ uri: string }>;
    /** Into the gallery. */
    savePicture(file: { data: string }): Promise<void>;
    /** Asks the player where to. Rejects with "canceled" when they go back. */
    saveText(file: { name: string; text: string }): Promise<void>;
}

export const Files = registerPlugin<FilesPlugin>("Files");
