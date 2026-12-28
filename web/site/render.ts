import { type PageName, pageBody } from "./content";
import { headTags, PAGES } from "./pages";
import { showWelcome } from "./welcomeGate";

/** The HTML entry for each site page, as Vite names it relative to the app root. */
export const PAGE_FILES: Record<string, PageName> = {
    "/index.html": "home",
    "/pi-digits.html": "digits",
    "/how-to-memorize-pi.html": "guide",
    "/privacy.html": "privacy",
    "/terms.html": "terms",
    "/404.html": "notFound",
};

/** Marks the page of someone who is signed in, so it doesn't ask them to. */
const MEMBER = `<script>try{if(localStorage.getItem("spidrun:person")!==null)document.documentElement.dataset.member=""}catch{}</script>`;

// Runs in the page's head, before first paint. Inside the Android app the page is served from https://localhost.
const GATE = `<script>try{const asks=new URLSearchParams(location.search);if((${showWelcome.toString()})({path:location.pathname,member:localStorage.getItem("spidrun:person")!==null,playing:sessionStorage.getItem("spidrun:playing")!==null,asked:asks.has("welcome"),started:asks.has("start")||asks.has("signin"),app:(location.protocol==="https:"&&location.hostname==="localhost")||!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())||matchMedia("(display-mode: standalone)").matches})){document.documentElement.dataset.welcome=localStorage.getItem("spidrun:visited")===null?"new":"back";for(const meta of document.querySelectorAll('meta[name="theme-color"]'))meta.content="#f7f9fa"}const theme=JSON.parse(localStorage.getItem("spidrun:app-theme"));if(theme==="light"||theme==="dark")document.documentElement.dataset.theme=theme}catch{}</script>
        <style>html[data-welcome] #root,html:not([data-welcome]) #welcome,html[data-welcome=new] [data-for=back],html[data-welcome=back] [data-for=new]{display:none}</style>`;

/** Fills a site page's placeholders; returns `html` unchanged for any other file. `pi` holds the digits after the decimal point. */
export function renderHtml(html: string, file: string, pi: string): string {
    const name = PAGE_FILES[file];

    if (name === undefined) {
        return html;
    }

    return html
        .replace("<!--site:head-->", () => headTags(PAGES[name]))
        .replace("<!--site:gate-->", () => (name === "home" ? `${GATE}${MEMBER}` : MEMBER))
        .replace("<!--site:body-->", () => pageBody(name, pi));
}
