/** Every address the app answers to. The `*` stands for anything. */
export const APP_ROUTES: readonly string[] = ["/", "/beat/*"];

// The home page is index.html itself; every other app route is served it with a 200.
const SCREENS = APP_ROUTES.filter((route) => route !== "/");

/** Cloudflare's `_redirects`: app routes load the app; any other unknown path gets the 404 page. */
export function redirectsFile(): string {
    return `${SCREENS.map((route) => `${route} / 200`).join("\n")}\n`;
}

/** Cloudflare's `_headers`: app screens are for players, not search results. */
export function headersFile(): string {
    return `${SCREENS.map((route) => `${route}\n  X-Robots-Tag: noindex`).join("\n")}\n`;
}
