/** Every address the app answers to. The `*` stands for anything. */
export const APP_ROUTES: readonly string[] = ["/", "/beat/*"];

// The home page is index.html itself; every other app route is served it with a 200.
const SCREENS = APP_ROUTES.filter((route) => route !== "/");

/** Cloudflare's `_redirects`: app routes load the app; any other unknown path gets the 404 page. */
export function redirectsFile(): string {
    return `${SCREENS.map((route) => `${route} / 200`).join("\n")}\n`;
}

/** For every answer: only over HTTPS, never inside another site's frame, and no guessing of file types. */
const SAFETY = [
    "Strict-Transport-Security: max-age=31536000",
    "X-Content-Type-Options: nosniff",
    "X-Frame-Options: DENY",
    "Referrer-Policy: strict-origin-when-cross-origin",
    "Content-Security-Policy: base-uri 'self'; object-src 'none'; frame-ancestors 'none'",
];

/** Cloudflare's `_headers`: app screens are for players, not search results. */
export function headersFile(): string {
    const rule = (route: string, headers: string[]): string =>
        [route, ...headers.map((header) => `  ${header}`)].join("\n");

    return `${[rule("/*", SAFETY), ...SCREENS.map((route) => rule(route, ["X-Robots-Tag: noindex"]))].join("\n")}\n`;
}
