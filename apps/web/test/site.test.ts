import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { pageBody } from "../site/content";
import { digitsBody } from "../site/digits";
import { headTags, PAGES, robotsTxt, sitemapXml } from "../site/pages";
import { renderHtml } from "../site/render";
import { APP_ROUTES, headersFile, redirectsFile } from "../site/routes";
import { showWelcome } from "../site/welcomeGate";
import { APK_URL } from "../src/lib/download";

const PI = readFileSync(join(__dirname, "../../../packages/core/data/pi-100k.txt"), "utf8").trim();

describe("app routes", () => {
    it("match every route the app declares, so none of them 404 on the website", () => {
        const app = readFileSync(join(__dirname, "../src/App.tsx"), "utf8");
        const declared = [...app.matchAll(/path="([^"*]+)"/g)].map((m) => m[1]).sort();

        expect([...APP_ROUTES].sort()).toEqual(declared);
    });

    it("serve the app for each route and keep app screens out of search results", () => {
        expect(redirectsFile()).toContain("/chunks/:n / 200");
        expect(redirectsFile()).not.toMatch(/^\/ \/ 200$/m);
        expect(headersFile()).toContain("/stats\n  X-Robots-Tag: noindex");
        expect(headersFile()).not.toMatch(/^\/\n/m);
    });
});

describe("the digits page", () => {
    const body = digitsBody(PI, 10_000);
    const groups = [...body.matchAll(/>(\d{10})</g)].map((m) => m[1]);

    it("lists 10,000 digits after 3., in groups of ten", () => {
        expect(body).toContain("3.");
        expect(groups).toHaveLength(1_000);
        expect(groups[0]).toBe("1415926535");
        expect(groups.join("")).toBe(PI.slice(0, 10_000));
    });

    it("gives each thousand an anchor and each row its first position", () => {
        expect([...body.matchAll(/id="from-(\d+)"/g)].map((m) => m[1])).toEqual(
            Array.from({ length: 10 }, (_, i) => String(i * 1000 + 1)),
        );
        expect(body).toContain('data-pos="9901"');
    });
});

describe("head tags", () => {
    it("give each page its title, description and canonical address", () => {
        const head = headTags(PAGES.digits);

        expect(head).toContain(`<title>${PAGES.digits.title}</title>`);
        expect(head).toContain('<link rel="canonical" href="https://spidrun.com/pi-digits" />');
        expect(head).toContain('<meta property="og:image" content="https://spidrun.com/og.png" />');
        expect(head).toContain('name="description"');
    });

    it("describe the app as structured data on the home page", () => {
        const json =
            /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(headTags(PAGES.home))?.[1] ?? "";
        const data = JSON.parse(json) as { "@graph": { "@type": string; name: string }[] };

        expect(data["@graph"].map((item) => item["@type"])).toEqual(["WebSite", "WebApplication"]);
        expect(data["@graph"].every((item) => item.name === "Spidrun")).toBe(true);
    });

    it("keep the 404 page out of the index", () => {
        expect(headTags(PAGES.notFound)).toContain('<meta name="robots" content="noindex" />');
        expect(headTags(PAGES.notFound)).not.toContain("canonical");
    });

    it("escape text that would break the markup", () => {
        expect(headTags({ ...PAGES.home, title: 'A "quoted" <title>' })).toContain(
            "<title>A &quot;quoted&quot; &lt;title&gt;</title>",
        );
    });
});

describe("crawler files", () => {
    it("list the public pages in the sitemap and point robots at it", () => {
        const urls = [...sitemapXml().matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);

        expect(urls).toEqual([
            "https://spidrun.com/",
            "https://spidrun.com/pi-digits",
            "https://spidrun.com/how-to-memorize-pi",
        ]);
        expect(robotsTxt()).toContain("Sitemap: https://spidrun.com/sitemap.xml");
    });
});

describe("the welcome page", () => {
    it("greets a first visit to the home page", () => {
        expect(showWelcome({ path: "/", visited: false, native: false, asked: false })).toBe(true);
    });

    it("shows again to a player who asks for it from the logo", () => {
        expect(showWelcome({ path: "/", visited: true, native: false, asked: true })).toBe(true);
    });

    it("stays out of the way of players, other pages and the Android app", () => {
        expect(showWelcome({ path: "/", visited: true, native: false, asked: false })).toBe(false);
        expect(showWelcome({ path: "/stats", visited: false, native: false, asked: false })).toBe(false);
        expect(showWelcome({ path: "/", visited: false, native: true, asked: true })).toBe(false);
    });
});

describe("page bodies", () => {
    const names = ["home", "digits", "guide", "notFound"] as const;

    it("give each page one main heading inside the shared header and footer", () => {
        for (const name of names) {
            const body = pageBody(name, PI);

            expect(body.match(/<h1[ >]/g)).toHaveLength(1);
            expect(body).toContain('<a class="wordmark" href="/"');
            expect(body).toContain("https://github.com/0x7030676e31/spidrun");
        }
    });

    it("mark the page you're on in the header", () => {
        expect(pageBody("guide", PI)).toContain('<a href="/how-to-memorize-pi" aria-current="page">');
        expect(pageBody("digits", PI)).toContain('<a href="/pi-digits" aria-current="page">');
    });

    it("let a first visitor start the app or get the Android app from the welcome", () => {
        const home = pageBody("home", PI);

        expect(home).toContain("data-welcome-start");
        expect(home).toContain(`href="${APK_URL}"`);
    });

    it("spell the pi-em so its word lengths give the digits of pi", () => {
        const sentence = pageBody("guide", PI).match(/“([^”]+)”/)?.[1] ?? "";
        const lengths = sentence.split(/\s+/).map((word) => word.replace(/[^a-z]/gi, "").length);

        expect(`${lengths[0]}.${lengths.slice(1).join("")}`).toBe(`3.${PI.slice(0, lengths.length - 1)}`);
        expect(lengths.length).toBeGreaterThan(10);
    });
});

describe("filling a page template", () => {
    const template = "<head><!--site:head--><!--site:gate--></head><body><!--site:body--></body>";

    it("puts each page's head tags and body into its template", () => {
        const html = renderHtml(template, "/pi-digits.html", PI);

        expect(html).toContain(`<title>${PAGES.digits.title}</title>`);
        expect(html).toContain('id="from-9001"');
        expect(html).not.toContain("<!--site:");
    });

    it("decides on the home page, before it paints, whether to show the welcome", () => {
        const html = renderHtml(template, "/index.html", PI);
        const gate = html.match(/<script>([^<]+)<\/script>/)?.[1] ?? "";

        expect(gate).toContain("spidrun:visited");
        expect(html).toContain("html[data-welcome] #root");
        expect(() => new Function(gate)).not.toThrow();
    });

    it("leaves files that aren't site pages alone", () => {
        expect(renderHtml(template, "/other.html", PI)).toBe(template);
    });
});

describe("the link preview image", () => {
    it("is the 1200 by 630 PNG the head tags promise", () => {
        const png = readFileSync(join(__dirname, "../public/og.png"));

        expect(png.readUInt32BE(16)).toBe(1200);
        expect(png.readUInt32BE(20)).toBe(630);
    });
});

describe("review fixes", () => {
    it("sends app routes typed with a trailing slash to the route itself", () => {
        expect(redirectsFile()).toContain("/stats/ /stats 301");
        expect(redirectsFile()).toContain("/chunks/:n/ /chunks/:n 301");
    });

    it("counts a player from before the welcome existed as visited", () => {
        const html = renderHtml("<head><!--site:gate--></head>", "/index.html", PI);
        const gate = html.match(/<script>([^<]+)<\/script>/)?.[1] ?? "";

        localStorage.clear();
        localStorage.setItem("spidrun:snapshot", "{}");
        delete document.documentElement.dataset.welcome;
        new Function(gate)();

        expect(document.documentElement.dataset.welcome).toBeUndefined();

        localStorage.clear();
        new Function(gate)();

        expect(document.documentElement.dataset.welcome).toBe("");
        delete document.documentElement.dataset.welcome;
    });

    it("says a group, not a chunk, is learned after three clean passes", () => {
        const home = pageBody("home", PI);

        expect(home).toContain("Three clean passes in a row and the group is learned");
        expect(home).not.toContain("sets the next target");
    });
});
