import { Show } from "solid-js";

import { isNative } from "../lib/platform";
import { APK_URL, AUTHOR, AUTHOR_URL, PRIVACY_URL, SOURCE_URL, TERMS_URL } from "../lib/project";
import styles from "./About.module.scss";
import { PhoneIcon } from "./icons";

const LINKS = [
    { name: "Source", url: SOURCE_URL },
    { name: "Privacy", url: PRIVACY_URL },
    { name: "Terms", url: TERMS_URL },
];

/** The Android app, the project's pages, and who makes it. */
export function About() {
    return (
        <div class={styles.about}>
            <Show when={!isNative()}>
                <a class={styles.app} href={APK_URL}>
                    <PhoneIcon />
                    Android app
                </a>
            </Show>
            <p>
                {LINKS.map(({ name, url }) => (
                    <a href={url} target="_blank" rel="noreferrer">
                        {name}
                    </a>
                ))}
            </p>
            <p>
                <a
                    href={`${SOURCE_URL}/releases/tag/v${__APP_VERSION__}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Version ${__APP_VERSION__}`}
                    title={`Build ${__APP_COMMIT__}`}
                >
                    {__APP_VERSION__}
                </a>
                <a href={AUTHOR_URL} target="_blank" rel="noreferrer" aria-label={`Made by ${AUTHOR}`}>
                    by {AUTHOR}
                </a>
            </p>
        </div>
    );
}
