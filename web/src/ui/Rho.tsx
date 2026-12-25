import { FIRST_WORN, type Worn } from "@spidrun/core";
import { type Accessor, createContext, onCleanup, onMount, useContext } from "solid-js";

import { isCalm } from "../lib/motion";
import { between } from "../lib/random";
import styles from "./Rho.module.scss";
import { type Costume, type RhoMood, rhoArt } from "./rhoArt";
import { costumeOf } from "./wearArt";

/** What the player picked to wear, for every Rho and every keypad under it. */
export const Wearing = createContext<Accessor<Worn>>(() => FIRST_WORN);

/** Rho, the bear. Always decoration: what he feels is also said in words next to him. */
export function Rho(props: {
    mood: RhoMood;
    /** Instead of what he has on. */
    worn?: Worn;
    /** Over what he has on. */
    costume?: Costume;
    class?: string;
}) {
    let rho!: SVGSVGElement;
    const wearing = useContext(Wearing);

    onMount(() => {
        let next: ReturnType<typeof setTimeout>;

        // One at a time rather than an endless animation, which would keep the whole page drawing.
        const blink = (): void => {
            if (!isCalm() && !document.hidden) {
                rho.querySelector("[data-eyes]")?.animate(
                    [{ transform: "none" }, { transform: "scaleY(0.08)" }, { transform: "none" }],
                    { duration: 210 },
                );
            }

            next = setTimeout(blink, between(3500, 7500));
        };

        next = setTimeout(blink, between(1500, 5000));
        onCleanup(() => clearTimeout(next));
    });

    return (
        <svg
            ref={rho}
            class={props.class ? `${styles.rho} ${props.class}` : styles.rho}
            viewBox="0 0 120 120"
            aria-hidden="true"
            data-mood={props.mood}
            innerHTML={rhoArt(props.mood, { ...costumeOf(props.worn ?? wearing()), ...props.costume })}
        />
    );
}
