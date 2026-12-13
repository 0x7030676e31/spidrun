import type { JSX } from "solid-js";

import { APK_URL } from "../../lib/download";
import styles from "./Banner.module.scss";

interface BannerProps {
    text: string;
    onDismiss(): void;
}

/** A one-line offer to download the APK, with a way to say no. */
export default function Banner(p: BannerProps): JSX.Element {
    return (
        <div class={styles.banner} role="status">
            <span>{p.text}</span>
            <a class={styles.download} href={APK_URL} target="_blank" rel="noopener">
                Download
            </a>
            <button type="button" class={styles.dismiss} onClick={() => p.onDismiss()}>
                Not now
            </button>
        </div>
    );
}
