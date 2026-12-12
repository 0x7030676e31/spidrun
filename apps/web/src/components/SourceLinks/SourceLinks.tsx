import type { JSX } from "solid-js";

import Icon from "../Icon/Icon";
import styles from "./SourceLinks.module.scss";

const REPO = "https://github.com/0x7030676e31/spidrun";
const AUTHOR = "https://github.com/0x7030676e31";

export default function SourceLinks(p: { class?: string }): JSX.Element {
    return (
        <div class={`${styles.links} ${p.class ?? ""}`}>
            <a class={styles.source} href={REPO} target="_blank" rel="noreferrer">
                <Icon name="github" size={18} />
                <span>Source</span>
            </a>
            <a href={AUTHOR} target="_blank" rel="noreferrer">
                @0x7030676e31
            </a>
        </div>
    );
}
