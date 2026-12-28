const VISITED = "spidrun:visited";
const PLAYING = "spidrun:playing";
/** The website's front page, also for someone who is signed in or playing. */
export const FRONT = "/?welcome";

/** What the app opens with: the player's day, or the place to sign in. */
export type Way = "play" | "sign-in";

/**
 * Runs `start` once the website's welcome is out of the way: at once when the head script left it hidden, otherwise when
 * its button is pressed. This tab stays in the app from then on. `greet` runs while it shows and returns its cleanup.
 */
export function afterWelcome(start: (way: Way) => void, greet: (welcome: HTMLElement) => () => void): void {
    const root = document.documentElement;
    const welcome = document.getElementById("welcome");
    const way: Way = new URLSearchParams(location.search).has("signin") ? "sign-in" : "play";

    let leave = (): void => {};

    const begin = (): void => {
        leave();
        welcome?.remove();
        delete root.dataset.welcome;

        if (/[?&](welcome|start|signin)\b/.test(location.search)) {
            history.replaceState(history.state, "", "/");
        }

        try {
            localStorage.setItem(VISITED, "1");
            sessionStorage.setItem(PLAYING, "1");
        } catch {
            // The app still starts; at worst the welcome shows again next time.
        }

        start(way);
    };

    if (root.dataset.welcome === undefined || welcome === null) {
        begin();
        return;
    }

    for (const button of welcome.querySelectorAll("[data-welcome-start]")) {
        button.addEventListener("click", begin, { once: true });
    }

    leave = greet(welcome);
}

/** Back to the website's front, for someone who signed out. */
export function goToWelcome(): void {
    try {
        sessionStorage.removeItem(PLAYING);
    } catch {
        // Then nothing was kept either.
    }

    location.assign("/");
}
