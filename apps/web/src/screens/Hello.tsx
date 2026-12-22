import { onMount } from "solid-js";

import { comeIn, isCalm, wait } from "../lib/motion";
import { Button } from "../ui/Button";
import { Rho } from "../ui/Rho";
import styles from "./Hello.module.scss";

const PI = "3.14159265358979";

/** The very first screen. Pi writes itself, digit by digit, and trails off. */
export function Hello(props: { onStart: () => void; onShowKnown: () => void }) {
    let page!: HTMLElement;
    let rho!: HTMLDivElement;
    let digits!: HTMLParagraphElement;
    let words!: HTMLDivElement;
    let foot!: HTMLDivElement;

    onMount(() => {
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

    const leave = async (then: () => void): Promise<void> => {
        page.inert = true;
        page.dataset.leaving = "";
        await wait(170);
        then();
    };

    return (
        <main ref={page} class={styles.page}>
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
                <Button kind="main" onClick={() => leave(props.onStart)}>
                    Start from the beginning
                </Button>
                <Button kind="quiet" onClick={() => leave(props.onShowKnown)}>
                    I already know some
                </Button>
            </div>
        </main>
    );
}
