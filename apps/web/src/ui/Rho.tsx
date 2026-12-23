import { FIRST_WORN, type Worn } from "@spidrun/core";
import { type Accessor, createContext, useContext } from "solid-js";

import { type RhoMood, rhoArt } from "./rhoArt";
import { costumeOf } from "./wearArt";

/** What the player picked to wear, for every Rho and every keypad under it. */
export const Wearing = createContext<Accessor<Worn>>(() => FIRST_WORN);

/** Rho, the bear. Always decoration: what he feels is also said in words next to him. */
export function Rho(props: {
    mood: RhoMood;
    /** Instead of what he has on. */
    worn?: Worn;
    class?: string;
}) {
    const wearing = useContext(Wearing);

    return (
        <svg
            class={props.class}
            viewBox="0 0 120 120"
            aria-hidden="true"
            data-mood={props.mood}
            innerHTML={rhoArt(props.mood, costumeOf(props.worn ?? wearing()))}
        />
    );
}
