import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

import { licensesFile, packageOf } from "../notices";
import { pageBody } from "../site/content";
import { digitsBody } from "../site/digits";
import { headTags, ORIGIN, PAGES, robotsTxt, sitemapXml } from "../site/pages";
import { PAGE_FILES, renderHtml } from "../site/render";
import { APP_ROUTES, headersFile, redirectsFile } from "../site/routes";
import { around } from "../site/search";
import { nextStep, press, STEPS, TRIAL, TRIAL_START, type Trial } from "../site/trial";
import { showWelcome } from "../site/welcomeGate";
import { movesOf, stopsOf } from "../src/lib/keypadPath";
import { APK_URL, AUTHOR_NAME, CONTACT, PRIVACY_URL, TERMS_URL } from "../src/lib/project";

const PI = readFileSync(join(__dirname, "../../core/data/pi-100k.txt"), "utf8").trim();

describe("app routes", () => {
    it("leave the home page and the static pages to their own files", () => {
        expect(APP_ROUTES).toEqual(["/", "/beat/*"]);
        expect(redirectsFile()).toBe("/beat/* / 200\n");
        expect(redirectsFile()).not.toMatch(/^\/ \/ 200$/m);
        expect(headersFile()).not.toMatch(/^\/\n/m);
    });

    it("keep the app's screens out of search and send the safety headers with everything", () => {
        const [all, beat] = headersFile().split("/beat/*\n");

        expect(all).toMatch(/^\/\*\n {2}Strict-Transport-Security: /);
        expect(all).toContain("frame-ancestors 'none'");
        expect(all).not.toContain("noindex");
        expect(beat).toBe("  X-Robots-Tag: noindex\n");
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
            "https://spidrun.com/privacy",
            "https://spidrun.com/terms",
        ]);
        expect(robotsTxt()).toContain("Sitemap: https://spidrun.com/sitemap.xml");
    });
});

describe("the welcome page", () => {
    const visit = { path: "/", member: false, playing: false, app: false, asked: false, started: false };

    it("greets whoever isn't signed in, on every visit", () => {
        expect(showWelcome(visit)).toBe(true);
    });

    it("shows to a player who asks for it from the logo", () => {
        expect(showWelcome({ ...visit, member: true, asked: true })).toBe(true);
    });

    it("stays out of the way of members, a tab that already plays, other pages and the installed app", () => {
        expect(showWelcome({ ...visit, member: true })).toBe(false);
        expect(showWelcome({ ...visit, playing: true })).toBe(false);
        expect(showWelcome({ ...visit, path: "/stats" })).toBe(false);
        expect(showWelcome({ ...visit, app: true, asked: true })).toBe(false);
    });
});

describe("page bodies", () => {
    const names = ["home", "digits", "guide", "privacy", "terms", "notFound"] as const;

    it("give each page one main heading inside the shared header and footer", () => {
        for (const name of names) {
            const body = pageBody(name, PI);

            expect(body.match(/<h1[ >]/g)).toHaveLength(1);
            expect(body).toContain('<a class="wordmark" href="/?welcome"');
            expect(body).toContain("https://github.com/0x7030676e31/spidrun");
            expect(body).toContain('href="/privacy"');
            expect(body).toContain('href="/terms"');
        }
    });

    it("mark the page you're on in the header", () => {
        expect(pageBody("guide", PI)).toContain('<a href="/how-to-memorize-pi" aria-current="page">');
        expect(pageBody("digits", PI)).toContain('<a href="/pi-digits" aria-current="page">');
    });

    it("let a first visitor start the app or get the Android app from the welcome", () => {
        const home = pageBody("home", PI);

        expect(home).toContain("data-welcome-start");
        expect(home).toContain('href="/?signin"');
        expect(home).toContain(`href="${APK_URL}"`);
    });

    it("spell the pi-em so its word lengths give the digits of pi", () => {
        const sentence = pageBody("guide", PI).match(/“([^”]+)”/)?.[1] ?? "";
        const lengths = sentence.split(/\s+/).map((word) => word.replace(/[^a-z]/gi, "").length);

        expect(`${lengths[0]}.${lengths.slice(1).join("")}`).toBe(`3.${PI.slice(0, lengths.length - 1)}`);
        expect(lengths.length).toBeGreaterThan(10);
    });
});

describe("the legal pages", () => {
    it("say who is responsible and how to reach them", () => {
        for (const name of ["privacy", "terms"] as const) {
            expect(pageBody(name, PI)).toContain(AUTHOR_NAME);
            expect(pageBody(name, PI)).toContain(`href="mailto:${CONTACT}"`);
        }
    });

    it("are where the app links to", () => {
        expect(PRIVACY_URL).toBe(ORIGIN + PAGES.privacy.path);
        expect(TERMS_URL).toBe(ORIGIN + PAGES.terms.path);
    });
});

describe("the licenses file", () => {
    const solid = join(__dirname, "../node_modules/solid-js/dist/solid.js");

    it("names a bundled file's package", () => {
        expect(packageOf("/a/node_modules/.bun/x@1/node_modules/@b/c/dist/d.js")).toBe(
            "/a/node_modules/.bun/x@1/node_modules/@b/c",
        );
        expect(packageOf("/a/web/src/App.tsx")).toBeNull();
    });

    it("has the text of each package in the build once, with the fonts and what Android adds", () => {
        const file = licensesFile([solid, `${solid}?again`, "/a/web/src/App.tsx"]);

        expect(file.match(/^solid-js /gm)).toHaveLength(1);
        expect(file).toContain("Ryan Carniato");
        expect(file).toContain("@capacitor/android");
        expect(file).toContain("The Nunito Project Authors");
        expect(file).toContain("Apache License");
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

        expect(gate).toContain("spidrun:person");
        expect(html).toContain("html[data-welcome] #root");
        expect(() => new Function(gate)).not.toThrow();
    });

    it("marks every page for someone who is signed in, so its header offers the app instead of signing in", () => {
        const page = document.documentElement;

        for (const file of Object.keys(PAGE_FILES)) {
            const script = renderHtml(template, file, PI).match(/<script>(try{if[^<]+)<\/script>/)?.[1] ?? "";
            localStorage.clear();
            new Function(script)();
            expect(page.dataset.member).toBeUndefined();

            localStorage.setItem("spidrun:person", "{}");
            new Function(script)();
            expect(page.dataset.member, file).toBe("");
            delete page.dataset.member;
        }

        localStorage.clear();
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

describe("the gate", () => {
    const gate =
        renderHtml("<!--site:gate-->", "/index.html", PI).match(/<script>([^<]+)<\/script>/)?.[1] ?? "";
    /** What the page is marked with, or null when the app comes at once. */
    const shown = (): string | null => {
        delete document.documentElement.dataset.welcome;
        new Function(gate)();
        const welcome = document.documentElement.dataset.welcome ?? null;
        delete document.documentElement.dataset.welcome;

        return welcome;
    };

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        history.replaceState(null, "", "/");
        window.matchMedia = () => ({ matches: false }) as MediaQueryList;
    });

    it("greets a new visitor and a guest who comes back, each in their own words", () => {
        expect(shown()).toBe("new");
        localStorage.setItem("spidrun:visited", "1");
        expect(shown()).toBe("back");
    });

    it("lets members and a tab that already plays through", () => {
        sessionStorage.setItem("spidrun:playing", "1");
        expect(shown()).toBeNull();
        sessionStorage.clear();
        localStorage.setItem("spidrun:person", "{}");
        expect(shown()).toBeNull();
    });

    it("goes straight to the app from Start learning and Sign in on another page", () => {
        history.replaceState(null, "", "/?start");
        expect(shown()).toBeNull();
        history.replaceState(null, "", "/?signin");
        expect(shown()).toBeNull();
    });
});

describe("the keypad path", () => {
    const paths = (digits: string) => movesOf(stopsOf(digits));

    it("counts a digit pressed several times in a row as one stop", () => {
        expect(stopsOf("26433").map((stop) => [stop.digit, stop.from, stop.times])).toEqual([
            ["2", 0, 1],
            ["6", 1, 1],
            ["4", 2, 1],
            ["3", 3, 2],
        ]);
    });

    it("keeps the way back apart from the way there", () => {
        const [there, back] = paths("141");
        const middle = (d: string | undefined) => d?.match(/Q(\S+ \S+)/)?.[1];

        expect(middle(there)).not.toBe(middle(back));
    });

    it("goes round a key in the way and straight otherwise", () => {
        expect(paths("46")[0]).not.toBe("M36 116Q118.0 116.0 200 116");
        expect(paths("45")[0]).toBe("M36 116Q77.0 116.0 118 116");
    });
});

describe("the welcome's lesson", () => {
    const type = (from: Trial, digits: string) => {
        let trial = from;
        const results = [...digits].map((digit) => {
            const pressed = press(trial, digit);
            trial = pressed.trial;

            return pressed.result;
        });

        return { trial, last: results.at(-1), results };
    };

    it("teaches the first digits of pi", () => {
        expect(TRIAL).toBe(PI.slice(0, TRIAL.length));
    });

    it("goes through every step to all ten digits from memory", () => {
        let trial = TRIAL_START;

        for (const step of STEPS) {
            const done = type(trial, TRIAL.slice(step.from, step.to));
            expect(done.last).toBe("done");
            trial = nextStep(done.trial);
        }

        expect(STEPS.at(-1)).toEqual({ from: 0, to: 10, recall: true });
    });

    it("asks again after a slip from memory, but not while following the path", () => {
        const followed = type(TRIAL_START, "17" + "4159");
        expect(followed.results[1]).toBe("wrong");
        expect(followed.last).toBe("done");

        const recalled = type(nextStep(followed.trial), "17" + "4159");
        expect(recalled.last).toBe("again");
        expect(type(recalled.trial, "14159").last).toBe("done");
    });
});

describe("finding digits", () => {
    it("shows a match with its neighbors, cut short at the start", () => {
        expect(around(PI, 1, 2, 3)).toEqual(["", "14", "159"]);
        expect(around(PI, 762, 6, 2)).toEqual(["34", "999999", "83"]);
    });

    it("is right about the 404 on the 404 page", () => {
        const position = Number(
            pageBody("notFound", PI)
                .match(/at digit ([\d,]+)/)?.[1]
                ?.replace(",", ""),
        );

        expect(PI.slice(position - 1, position + 2)).toBe("404");
    });
});
