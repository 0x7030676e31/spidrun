export interface WelcomeCheck {
    path: string;
    /** Someone is signed in in this browser. */
    member: boolean;
    /** The app was opened in this tab before, so loading the page again stays in it. */
    playing: boolean;
    /** The Android app, or the website installed as one. */
    app: boolean;
    /** The address carries ?welcome. */
    asked: boolean;
    /** The address carries ?start or ?signin, as the links on the other public pages do. */
    started: boolean;
}

/**
 * Whether the home page shows the welcome instead of the app: on the website, to whoever isn't signed in.
 * It runs inline in index.html before the first paint, so it must stay self-contained.
 */
export function showWelcome(c: WelcomeCheck): boolean {
    return c.path === "/" && !c.app && !c.started && (c.asked || !(c.member || c.playing));
}
