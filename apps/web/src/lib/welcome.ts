const VISITED = "spidrun:visited";

/**
 * Runs `start` once the welcome is out of the way: at once when the head script left it hidden,
 * otherwise when "Start learning" is pressed. Either way the welcome won't show again.
 */
export function afterWelcome(start: () => void): void {
    const root = document.documentElement;
    const welcome = document.getElementById("welcome");

    const begin = (): void => {
        welcome?.remove();
        delete root.dataset.welcome;

        try {
            localStorage.setItem(VISITED, "1");
        } catch {
            // Without storage the welcome shows on each visit, which is harmless.
        }

        start();
    };

    if (root.dataset.welcome === undefined) {
        begin();
        return;
    }

    welcome?.querySelector("[data-welcome-start]")?.addEventListener("click", begin, { once: true });
}
