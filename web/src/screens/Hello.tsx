import { onMount, Show } from "solid-js";

import { comeIn, isCalm } from "../lib/motion";
import { Button } from "../ui/Button";
import { CloseIcon } from "../ui/icons";
import { Rho } from "../ui/Rho";
import styles from "./Hello.module.scss";

const PI = "3.14159265358979";

/** The opening plays once. Coming back from another screen only fades it in. */
let isKnown = false;

interface HelloProps {
    onStart: () => void;
    onShowKnown: () => void;
    /** To look around first. */
    onSkip: () => void;
    /** For someone who played on another device. Missing where there is nothing to sign in to. */
    onSignIn?: () => void;
}

/** The very first screen. Pi writes itself, digit by digit, and trails off. */
export function Hello(props: HelloProps) {
    let page!: HTMLElement;
    let rho!: HTMLDivElement;
    let digits!: HTMLParagraphElement;
    let words!: HTMLDivElement;
    let foot!: HTMLDivElement;

    onMount(() => {
        // So Enter begins, without a click first.
        foot.querySelector("button")?.focus({ preventScroll: true });

        if (isKnown) {
            comeIn(page, 0, "translateX(-16px)", 240);
            return;
        }

        isKnown = true;

        if (isCalm()) {
            return;
        }

        rho.animate(
            [
                { opacity: 0, transform: "translateY(40px) scale(0.7)" },
                { opacity: 1, transform: "translateY(-10px) scale(1.04)", offset: 0.55 },
                { transform: "scale(1.03, 0.96)", offset: 0.78 },
                { transform: "none" },
            ],
            { duration: 760, delay: 120, fill: "backwards", easing: "ease-out" },
        );

        for (const [i, digit] of [...digits.children].entries()) {
            comeIn(digit, 620 + i * 85, "translateY(8px)", 200);
        }

        comeIn(words, 760);
        comeIn(foot, 1100, "translateY(18px)");
    });

    return (
        <main ref={page} class={styles.page}>
            <button type="button" class={styles.skip} aria-label="Skip" onClick={() => props.onSkip()}>
                <CloseIcon />
            </button>
            <div class={styles.middle}>
                <div ref={rho} class={styles.rho}>
                    <Rho mood="waving" />
                </div>
                <p ref={digits} class={styles.digits} aria-hidden="true">
                    {[...PI].map((digit) => (
                        <span>{digit}</span>
                    ))}
                </p>
                <div ref={words}>
                    <h1>Hi, I'm Rho</h1>
                    <p class={styles.say}>Let's learn pi by heart, a few digits at a time.</p>
                </div>
            </div>
            <div ref={foot} class={styles.foot}>
                <Button kind="main" onClick={() => props.onStart()}>
                    Start from the beginning
                </Button>
                <Button kind={props.onSignIn ? "second" : "quiet"} onClick={() => props.onShowKnown()}>
                    I already know some
                </Button>
                <Show when={props.onSignIn}>
                    {(signIn) => (
                        <Button kind="quiet" onClick={() => signIn()()}>
                            I have an account
                        </Button>
                    )}
                </Show>
            </div>
        </main>
    );
}
