import { type Navigator, useNavigate } from "@solidjs/router";
import type { JSX, ParentProps } from "solid-js";

import Icon from "../Icon/Icon";
import styles from "./Page.module.scss";

interface PageProps {
    title: string;
    back?: { href: string; label: string };
}

// Screen tests render screens without a router; the back link then falls back to a plain link.
function useOptionalNavigate(): Navigator | null {
    try {
        return useNavigate();
    } catch {
        return null;
    }
}

/** Frame for the screens outside a run: a back link, the title, then the content. */
export default function Page(p: ParentProps<PageProps>): JSX.Element {
    const navigate = useOptionalNavigate();
    const href = (): string => p.back?.href ?? "/";

    const onClick = (event: MouseEvent): void => {
        if (navigate !== null) {
            event.preventDefault();
            navigate(href());
        }
    };

    return (
        <div class={styles.page}>
            <a class={styles.back} href={href()} onClick={onClick}>
                <Icon name="back" size={18} stroke={2.5} />
                {p.back?.label ?? "Home"}
            </a>
            <h1>{p.title}</h1>
            {p.children}
        </div>
    );
}
