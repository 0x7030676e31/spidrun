const VISITED = "spidrun:visited";

/**
 * Runs `start` once the website's welcome is out of the way: at once when the head script left it hidden, otherwise when
 * "Start learning" is pressed. Either way the welcome won't show again. `greet` runs while it shows and returns its cleanup.
 */
export function afterWelcome(start: () => void, greet: (welcome: HTMLElement) => () => void): void {
    const root = document.documentElement;
    const welcome = document.getElementById("welcome");

    let leave = (): void => {};

    const begin = (): void => {
        leave();
        welcome?.remove();
        delete root.dataset.welcome;

        if (/[?&](welcome|start)\b/.test(location.search)) {
            history.replaceState(history.state, "", "/");
        }

        try {
            localStorage.setItem(VISITED, "1");
        } catch {
            // The app still starts; at worst the welcome shows again next time.
        }

        start();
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
