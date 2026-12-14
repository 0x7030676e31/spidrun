import { APK_URL } from "../src/lib/download";
import { digitsBody } from "./digits";
import { PAGES } from "./pages";

export type PageName = keyof typeof PAGES;

const SOURCE = "https://github.com/0x7030676e31/spidrun";
const DIGITS_SHOWN = 10_000;

const NAV = [PAGES.digits, PAGES.guide].map((page) => ({
    path: page.path,
    label: page === PAGES.digits ? "Digits of pi" : "How to memorize pi",
}));

function frame(current: string, main: string): string {
    const links = NAV.map((link) =>
        link.path === current
            ? `<a href="${link.path}" aria-current="page">${link.label}</a>`
            : `<a href="${link.path}">${link.label}</a>`,
    ).join("");

    return `<header class="bar">
    <a class="wordmark" href="/" aria-label="Spidrun home"><img src="/favicon.svg" width="32" height="32" alt="" /><span>s<span class="pi">pi</span>drun</span></a>
    <nav aria-label="Pages">${links}</nav>
</header>
<main class="page">
${main}
</main>
<footer class="foot">
    <p>Spidrun is free and open source. <a href="${SOURCE}">Source on GitHub</a></p>
</footer>`;
}

function welcome(pi: string): string {
    const groups = [0, 10, 20].map((start) => `<span>${pi.slice(start, start + 10)}</span>`).join(" ");

    return `<section class="hero">
    <h1>Learn the digits of pi, a few each day</h1>
    <p class="lead">Spidrun is a free trainer for memorizing pi. You learn ten digits at a time, practise them until you can type them without a mistake, then recite from the start to see how far you get.</p>
    <p class="sample" aria-hidden="true"><span class="three">3.</span>${groups}</p>
    <div class="actions">
        <button type="button" data-variant="primary" data-welcome-start>Start learning</button>
        <a href="${APK_URL}">Get the Android app</a>
    </div>
</section>
<section class="points">
    <div>
        <h2>Learning</h2>
        <p>Pi is split into chunks of 100 digits and groups of 10. While you learn a group, Spidrun shows the path its digits trace on the keypad. Three clean passes in a row and the group is learned. Once every group in a chunk is, so is the chunk.</p>
    </div>
    <div>
        <h2>Ranked runs</h2>
        <p>Type pi from the first digit with three lives. Half your best run is the day's target, and reaching it keeps your streak going.</p>
    </div>
    <div>
        <h2>Every day</h2>
        <p>There's a daily challenge and a few quests. On Android, home screen widgets show your streak and today's progress.</p>
    </div>
</section>
<p class="more">Also on this site: <a href="${PAGES.digits.path}">the first 10,000 digits of pi</a> and <a href="${PAGES.guide.path}">a guide to memorizing pi</a>.</p>`;
}

const GUIDE = `<article class="prose">
    <h1>How to memorize pi</h1>
    <p class="lead">You don't need an unusual memory to learn hundreds of digits of pi. What works is learning small pieces, checking them strictly and reciting from the beginning often. This guide describes that method. Spidrun is built around it.</p>

    <h2>Split the digits into groups and chunks</h2>
    <p>Split the digits into groups of 10 and the groups into chunks of 100. Ten digits is short enough to hold in your head while you repeat it. Learn one group, then the next, and practise the two together before you add a third.</p>

    <h2>Use the shape on the keypad</h2>
    <p>Typing a group on a keypad moves your finger along a path, and different groups make different paths. When a digit slips, the shape of the path often brings it back. Spidrun draws this path for each group while you learn it.</p>

    <h2>Three clean passes</h2>
    <p>Don't count a group as learned the first time you get it right. Type it three times in a row without a mistake. A mistake resets the count to zero.</p>

    <h2>Recite from the start</h2>
    <p>You'll need every group in order, so practising them one at a time isn't enough. Recite from 3.14 to the end of what you know at least once a day. When you add a group, start a few digits before it, so you also practise the join.</p>

    <h2>Practise the weak spots</h2>
    <p>Note the groups where you make mistakes or hesitate, and practise them on their own before your next full recital.</p>

    <h2>Keep sessions short and daily</h2>
    <p>Ten minutes every day works better than an hour once a week, because you review the digits before you forget them. At one new group a day, you'd reach 1,000 digits in about 100 days.</p>

    <h2>Other methods</h2>
    <p>A pi-em is a sentence in which each word's length is a digit. “How I want a drink, alcoholic of course, after the heavy lectures involving quantum mechanics” gives 3.14159265358979. It's hard to extend much further than that.</p>
    <p>The Major system turns each digit into a consonant sound, so a run of digits becomes a word you can picture. A memory palace places those pictures along a route through a place you know well, and you walk the route to recall them. Memory competitors combine the two to learn tens of thousands of digits.</p>

    <p class="next"><a href="/">Start learning in Spidrun</a> or read <a href="${PAGES.digits.path}">the first 10,000 digits</a>.</p>
</article>`;

const NOT_FOUND = `<section class="prose">
    <h1>Page not found</h1>
    <p class="lead">There's nothing at this address.</p>
    <p class="next"><a href="/">Go to Spidrun</a></p>
</section>`;

/** The visible content of a page, with the shared header and footer. `pi` holds the digits after the decimal point. */
export function pageBody(name: PageName, pi: string): string {
    const page = PAGES[name];

    switch (name) {
        case "home":
            return frame(page.path, welcome(pi));
        case "digits":
            return frame(
                page.path,
                `<div class="digits">${digitsBody(pi, DIGITS_SHOWN)}\n<p class="next"><a href="/">Learn them in Spidrun</a></p></div>`,
            );
        case "guide":
            return frame(page.path, GUIDE);
        case "notFound":
            return frame(page.path, NOT_FOUND);
    }
}
