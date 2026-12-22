import { type RhoMood, rhoArt } from "./rhoArt";

/** Rho, the bear. Always decoration: what he feels is also said in words next to him. */
export function Rho(props: { mood: RhoMood; class?: string }) {
    return (
        <svg
            class={props.class}
            viewBox="0 0 120 120"
            aria-hidden="true"
            data-mood={props.mood}
            innerHTML={rhoArt(props.mood)}
        />
    );
}
