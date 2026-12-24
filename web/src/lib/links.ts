import { type Challenge, challengePath, readChallenge } from "@spidrun/core";
import { createSignal } from "solid-js";

import { log } from "./log";

export const SITE = "https://spidrun.com";

const [opened, setOpened] = createSignal<Challenge | null>(null, { equals: false });

/** The challenge of a link that was just opened. Whoever shows it puts it away. */
export { opened as openedChallenge };

export const putChallengeAway = (): void => void setOpened(null);

/** A link the app was opened with, on the phone or in the address bar. One it doesn't know only opens the app. */
export function openLink(link: string): void {
    const challenge = readChallenge(link);
    log("start", () => (challenge ? `a link asks to beat ${challenge.digits}` : "a link has no challenge"));

    if (challenge) {
        setOpened(challenge);
    }
}

/** Reads the address of the website and tidies it, so loading the page again doesn't ask again. */
export function readAddress(): void {
    const { pathname, search } = location;

    if (pathname.startsWith("/beat")) {
        openLink(pathname + search);
        history.replaceState(null, "", "/");
    }
}

export const linkTo = (challenge: Challenge): string => SITE + challengePath(challenge);
