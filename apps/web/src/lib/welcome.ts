import { storedTheme, syncThemeColor } from "./theme";
import { swapView } from "./transitions";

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
        syncThemeColor(storedTheme());

        if (location.search.includes("welcome")) {
            history.replaceState(history.state, "", "/");
        }

        try {
            localStorage.setItem(VISITED, "1");
        } catch {
            // The app still starts; at worst the welcome shows again next time.
        }

        start();
    };

    if (root.dataset.welcome === undefined) {
        begin();
        return;
    }

    welcome
        ?.querySelector("[data-welcome-start]")
        ?.addEventListener("click", () => swapView("forward", begin), { once: true });
}
