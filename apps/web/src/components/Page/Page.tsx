import { type JSX, type ParentProps, Show } from "solid-js";

import Icon from "../Icon/Icon";
import styles from "./Page.module.scss";

interface PageProps {
    title: string;
    back?: { href: string; label: string };
    /** A tab screen inside the shell: the tab bar replaces the back link. */
    tab?: boolean;
    /** Sits at the title's end, e.g. Rho. */
    aside?: JSX.Element;
}

/** Back link for the modes opened from the Train tab. */
export const TRAIN = { href: "/train", label: "Train" };

/** Frame for the screens outside a run: a back link, the title, then the content. */
export default function Page(p: ParentProps<PageProps>): JSX.Element {
    // A plain link: the router intercepts same-origin clicks, and tests render screens without one.
    return (
        <div class={styles.page}>
            <Show when={p.tab !== true}>
                <a class={styles.back} href={p.back?.href ?? "/"}>
                    <Icon name="back" size={18} stroke={2.5} />
                    {p.back?.label ?? "Today"}
                </a>
            </Show>
            <Show when={p.aside} fallback={<h1>{p.title}</h1>}>
                <div class={styles.titleRow}>
                    <h1>{p.title}</h1>
                    {p.aside}
                </div>
            </Show>
            {p.children}
        </div>
    );
}
