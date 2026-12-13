import { type JSX, Show } from "solid-js";

import { APK_URL } from "../../lib/download";
import { isNative } from "../../lib/platform";
import { APP_COMMIT, APP_VERSION, RELEASE_URL } from "../../lib/version";
import Icon from "../Icon/Icon";
import styles from "./SourceLinks.module.scss";

const REPO = "https://github.com/0x7030676e31/spidrun";
const AUTHOR = "https://github.com/0x7030676e31";

interface SourceLinksProps {
    class?: string;
    /** Whether to include the APK link; off where the app has a link of its own. */
    app?: boolean;
}

export default function SourceLinks(p: SourceLinksProps): JSX.Element {
    return (
        <div class={`${styles.links} ${p.class ?? ""}`}>
            <a class={styles.link} href={REPO} target="_blank" rel="noreferrer">
                <Icon name="github" size={18} />
                <span>Source</span>
            </a>
            <a class={styles.link} href={AUTHOR} target="_blank" rel="noreferrer" aria-label="@0x7030676e31">
                <Icon name="at-sign" size={18} />
                <span>0x7030676e31</span>
            </a>
            <a
                class={styles.link}
                href={RELEASE_URL}
                target="_blank"
                rel="noreferrer"
                title={`Build ${APP_COMMIT}`}
            >
                <Icon name="tag" size={18} />
                <span>v{APP_VERSION}</span>
            </a>
            <Show when={p.app !== false && !isNative()}>
                <a class={styles.link} href={APK_URL}>
                    <Icon name="smartphone" size={18} />
                    <span>Android app</span>
                </a>
            </Show>
        </div>
    );
}
