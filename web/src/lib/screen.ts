import { type Accessor, createSignal } from "solid-js";

/** Follows a media query. The same ones are in styles/mixins.scss, as `desk` and `wide`. */
function matching(query: string): Accessor<boolean> {
    const media = window.matchMedia(query);
    const [matches, setMatches] = createSignal(media.matches);
    media.addEventListener?.("change", () => setMatches(media.matches));

    return matches;
}

/** The tabs are under the page, not next to it. */
export const isUpright = matching("(max-width: 999px) and (min-height: 481px)");

/** Room for a bar at the left that stays while pages change. */
export const hasSidebar = matching("(min-width: 1000px) and (min-height: 481px)");

/** Room for a second column at the right as well. */
export const hasRail = matching("(min-width: 1240px) and (min-height: 481px)");
