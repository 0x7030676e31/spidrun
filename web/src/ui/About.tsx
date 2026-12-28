import { Show } from "solid-js";

import { isNative } from "../lib/platform";
import { APK_URL, AUTHOR, AUTHOR_URL, PRIVACY_URL, SOURCE_URL, TERMS_URL } from "../lib/project";
import styles from "./About.module.scss";
import { GitHubMark } from "./brands";
import { PageIcon, PersonIcon, PhoneIcon, ShieldIcon, TagIcon } from "./icons";

/** Who makes this, where its source is and which version it is. */
export function About() {
    return (
        <ul class={styles.about}>
            <li>
                <a href={SOURCE_URL} target="_blank" rel="noreferrer">
                    <GitHubMark />
                    Source
                </a>
            </li>
            <li>
                <a href={AUTHOR_URL} target="_blank" rel="noreferrer" aria-label={`Made by ${AUTHOR}`}>
                    <PersonIcon />
                    {AUTHOR}
                </a>
            </li>
            <li>
                <a
                    href={`${SOURCE_URL}/releases/tag/v${__APP_VERSION__}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Version ${__APP_VERSION__}`}
                    title={`Build ${__APP_COMMIT__}`}
                >
                    <TagIcon />
                    {__APP_VERSION__}
                </a>
            </li>
            <li>
                <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
                    <ShieldIcon />
                    Privacy
                </a>
            </li>
            <li>
                <a href={TERMS_URL} target="_blank" rel="noreferrer">
                    <PageIcon />
                    Terms
                </a>
            </li>
            <Show when={!isNative()}>
                <li>
                    <a href={APK_URL}>
                        <PhoneIcon />
                        Android app
                    </a>
                </li>
            </Show>
        </ul>
    );
}
