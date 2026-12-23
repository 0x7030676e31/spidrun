export interface WelcomeCheck {
    path: string;
    /** The app has run in this browser before. */
    visited: boolean;
    native: boolean;
    /** The address carries ?welcome, as the logo's link does. */
    asked: boolean;
    /** The address carries ?start, as "Start learning" on the other public pages does. */
    started: boolean;
}

/**
 * Whether the home page shows the welcome instead of the app: only for a first visit on the website.
 * It runs inline in index.html before the first paint, so it must stay self-contained.
 */
export function showWelcome(c: WelcomeCheck): boolean {
    return !c.native && !c.started && (c.asked || !c.visited) && c.path === "/";
}
