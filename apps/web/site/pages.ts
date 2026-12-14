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
            "A free trainer for memorizing pi. Learn the digits ten at a time, see each group as a shape, and test yourself from 3.14 on. On the web and Android.",
        indexed: true,
        home: true,
    },
    digits: {
        path: "/pi-digits",
        title: "The first 10,000 digits of pi · Spidrun",
        description:
            "Pi to 10,000 decimal places, in groups of ten with a hundred to a row and every row numbered, ready to read, search or learn.",
        indexed: true,
    },
    guide: {
        path: "/how-to-memorize-pi",
        title: "How to memorize pi, step by step · Spidrun",
        description:
            "A method that works: learn pi in chunks of a hundred and groups of ten, picture each group, pass it clean three times, and recall from the start every day.",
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
