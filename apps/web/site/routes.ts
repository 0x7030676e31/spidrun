/** Every path the app's router declares. A test keeps this in step with App.tsx. */
export const APP_ROUTES: readonly string[] = [
    "/",
    "/train",
    "/chunks",
    "/reference",
    "/stats",
    "/profile",
    "/settings",
    "/signin",
    "/ranked",
    "/sequence",
    "/challenge",
    "/practice",
    "/chunks/:n",
    "/chest/:slot",
    "/review",
];

// The home page is index.html itself; every other app route is served it with a 200.
const SCREENS = APP_ROUTES.filter((route) => route !== "/");

/** Cloudflare's `_redirects`: app routes load the app; any other unknown path gets the 404 page. */
export function redirectsFile(): string {
    const slashes = SCREENS.map((route) => `${route}/ ${route} 301`);
    const rewrites = SCREENS.map((route) => `${route} / 200`);

    return `${[...slashes, ...rewrites].join("\n")}\n`;
}

/** Cloudflare's `_headers`: app screens are for players, not search results. */
export function headersFile(): string {
    return `${SCREENS.map((route) => `${route}\n  X-Robots-Tag: noindex`).join("\n")}\n`;
}
