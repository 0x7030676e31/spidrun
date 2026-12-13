import { A } from "@solidjs/router";
import { type JSX, Show } from "solid-js";

import Icon, { type IconName } from "../Icon/Icon";
import styles from "./ModeCard.module.scss";

interface ModeCardProps {
    href: string;
    icon: IconName;
    title: string;
    detail?: string;
    /** Shown large on the right, e.g. the threshold or a percent. */
    figure?: string;
    primary?: boolean;
}

/** A pressable link to a mode: icon, title, an optional line of detail and an optional figure. */
export default function ModeCard(p: ModeCardProps): JSX.Element {
    return (
        <A class={styles.card} href={p.href} data-variant={p.primary ? "primary" : undefined}>
            <span class={styles.icon}>
                <Icon name={p.icon} size={28} stroke={2.25} />
            </span>
            <span class={styles.text}>
                <span class={styles.title}>{p.title}</span>
                <Show when={p.detail}>
                    <span class={styles.detail}>{p.detail}</span>
                </Show>
            </span>
            <Show when={p.figure}>
                <span class={styles.figure}>{p.figure}</span>
            </Show>
        </A>
    );
}
