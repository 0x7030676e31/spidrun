import { type JSX, splitProps } from "solid-js";

import styles from "./Button.module.scss";

interface ButtonProps extends JSX.ButtonHTMLAttributes<HTMLButtonElement> {
    /** The one thing to do next is `main`; anything beside it is `quiet`. */
    kind: "main" | "quiet";
}

export function Button(props: ButtonProps) {
    const [own, rest] = splitProps(props, ["kind"]);

    return <button type="button" class={styles[own.kind]} {...rest} />;
}
