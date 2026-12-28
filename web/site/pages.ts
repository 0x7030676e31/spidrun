import { escapeHtml } from "./html";

export const ORIGIN = "https://spidrun.com";
const NAME = "Spidrun";
const IMAGE = `${ORIGIN}/og.png`;

export interface PageMeta {
    /** The address it is served at. */
    path: string;
    title: string;
    description: string;
    /** False keeps the page out of search results and the sitemap. */
    indexed: boolean;
    /** Adds the site and app as structured data. */
    home?: boolean;
}

export const PAGES = {
    home: {
        path: "/",
        title: "Spidrun: learn the digits of pi, a few each day",
        description:
            "A free trainer for memorizing pi. Follow each group of digits as a path on the keypad, type it back from memory, and see how far you get. On the web and Android.",
        indexed: true,
        home: true,
    },
    digits: {
        path: "/pi-digits",
        title: "The first 10,000 digits of pi · Spidrun",
        description:
            "Pi to 10,000 decimal places, with every hundred digits numbered. Find your birthday or any other number in the first 100,000 digits.",
        indexed: true,
    },
    guide: {
        path: "/how-to-memorize-pi",
        title: "How to memorize pi, step by step · Spidrun",
        description:
            "Learn pi in groups of five: follow each group's path on a keypad, type it back from memory, join it to the last one, and recite from the start every day.",
        indexed: true,
    },
    privacy: {
        path: "/privacy",
        title: "Privacy · Spidrun",
        description:
            "What Spidrun keeps about you, where, why and for how long, and how to download or delete it. No ads, no analytics and no cookies.",
        indexed: true,
    },
    terms: {
        path: "/terms",
        title: "Terms · Spidrun",
        description: "The rules for using Spidrun, a free game for learning the digits of pi.",
        indexed: true,
    },
    notFound: {
        path: "/404",
        title: "Page not found · Spidrun",
        description: "There's nothing at this address.",
        indexed: false,
    },
} satisfies Record<string, PageMeta>;

const STRUCTURED = {
    "@context": "https://schema.org",
    "@graph": [
        { "@type": "WebSite", name: NAME, url: `${ORIGIN}/` },
        {
            "@type": "WebApplication",
            name: NAME,
            url: `${ORIGIN}/`,
            description: PAGES.home.description,
            applicationCategory: "EducationalApplication",
            operatingSystem: "Web, Android",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        },
    ],
};

/** The tags for a page's <head>: title, description, canonical address and link previews. */
export function headTags(page: PageMeta): string {
    const url = `${ORIGIN}${page.path}`;
    const title = escapeHtml(page.title);
    const description = escapeHtml(page.description);
    const tags = [
        `<title>${title}</title>`,
        `<meta name="description" content="${description}" />`,
        page.indexed ? `<link rel="canonical" href="${url}" />` : `<meta name="robots" content="noindex" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:site_name" content="${NAME}" />`,
        `<meta property="og:title" content="${title}" />`,
        `<meta property="og:description" content="${description}" />`,
        `<meta property="og:url" content="${url}" />`,
        `<meta property="og:image" content="${IMAGE}" />`,
        `<meta property="og:image:width" content="1200" />`,
        `<meta property="og:image:height" content="630" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
    ];

    if (page.home === true) {
        // "<" can't occur in this JSON, so it can't close the script element early.
        tags.push(`<script type="application/ld+json">${JSON.stringify(STRUCTURED)}</script>`);
    }

    return tags.join("\n        ");
}

const PUBLIC = Object.values(PAGES).filter((page) => page.indexed);

export function sitemapXml(): string {
    const urls = PUBLIC.map((page) => `  <url><loc>${ORIGIN}${page.path}</loc></url>`).join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(): string {
    return `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;
}
