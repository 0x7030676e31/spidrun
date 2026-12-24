import { type JSX, splitProps } from "solid-js";

import styles from "./Button.module.scss";

interface ButtonProps extends JSX.ButtonHTMLAttributes<HTMLButtonElement> {
    /**
     * The one thing to do next is `main`. Something else worth doing is `second`, and the way out is `quiet`. There is
     * never more than one quiet button together.
     */
    kind: "main" | "second" | "quiet";
}

export function Button(props: ButtonProps) {
    const [own, rest] = splitProps(props, ["kind"]);

    return <button type="button" class={styles[own.kind]} {...rest} />;
}
