import { type PageName, pageBody } from "./content";
import { headTags, PAGES } from "./pages";
import { showWelcome } from "./welcomeGate";

/** The HTML entry for each site page, as Vite names it relative to the app root. */
export const PAGE_FILES: Record<string, PageName> = {
    "/index.html": "home",
    "/pi-digits.html": "digits",
    "/how-to-memorize-pi.html": "guide",
    "/404.html": "notFound",
};

// Runs in the page's head, before first paint. A saved snapshot marks a player from before the welcome existed. Inside the Android app the page is served from https://localhost.
const GATE = `<script>try{if((${showWelcome.toString()})({path:location.pathname,visited:localStorage.getItem("spidrun:visited")!==null||localStorage.getItem("spidrun:snapshot")!==null,asked:new URLSearchParams(location.search).has("welcome"),started:new URLSearchParams(location.search).has("start"),native:(location.protocol==="https:"&&location.hostname==="localhost")||!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())})){document.documentElement.dataset.welcome="";for(const meta of document.querySelectorAll('meta[name="theme-color"]'))meta.content="#f7f9fa"}const theme=JSON.parse(localStorage.getItem("spidrun:app-theme"));if(theme==="light"||theme==="dark")document.documentElement.dataset.theme=theme}catch{}</script>
        <style>html[data-welcome] #root,html:not([data-welcome]) #welcome{display:none}</style>`;

/** Fills a site page's placeholders; returns `html` unchanged for any other file. `pi` holds the digits after the decimal point. */
export function renderHtml(html: string, file: string, pi: string): string {
    const name = PAGE_FILES[file];

    if (name === undefined) {
        return html;
    }

    return html
        .replace("<!--site:head-->", () => headTags(PAGES[name]))
        .replace("<!--site:gate-->", () => (name === "home" ? GATE : ""))
        .replace("<!--site:body-->", () => pageBody(name, pi));
}
