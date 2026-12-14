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
    <p class="lead">Spidrun teaches pi ten digits at a time. Learn a group, see it as a shape on the keypad and practise it until it sticks. Then recall from 3.14 onward and go a little further each day.</p>
    <p class="sample" aria-hidden="true"><span class="three">3.</span>${groups}</p>
    <div class="actions">
        <button type="button" data-variant="primary" data-welcome-start>Start learning</button>
        <a href="${APK_URL}">Get the Android app</a>
    </div>
</section>
<section class="points">
    <div>
        <h2>Learn in small pieces</h2>
        <p>Pi comes in chunks of a hundred digits, split into groups of ten. Each group is drawn as a path on the keypad, so you remember a shape as well as a number. A group is learned after three clean passes in a row, and a chunk once all its groups are.</p>
    </div>
    <div>
        <h2>Test yourself from the start</h2>
        <p>In a ranked run you type pi from the first digit with three lives. Your best run sets each day's target, so you always know how far to aim.</p>
    </div>
    <div>
        <h2>Come back each day</h2>
        <p>A daily challenge, a streak and a goal keep the habit going. On Android, home screen widgets show your streak and today's progress.</p>
    </div>
</section>
<p class="more">New to it? Read <a href="${PAGES.guide.path}">how to memorize pi</a>, or look up <a href="${PAGES.digits.path}">the first 10,000 digits</a>.</p>`;
}

const GUIDE = `<article class="prose">
    <h1>How to memorize pi</h1>
    <p class="lead">People who know pi to hundreds of digits rarely have a special talent. They learned it in small pieces, went over those pieces often and recalled from the start. Here's a method that works, and how Spidrun puts each step into practice.</p>

    <h2>Break it into chunks and groups</h2>
    <p>Split pi into chunks of a hundred digits, and each chunk into ten groups of ten. Ten digits is about as much as you can hold at once, and a hundred is a size you can master in a few sessions. Learn one group, then the next, then join them.</p>

    <h2>See each group as a shape</h2>
    <p>Type a group on a keypad and your finger traces a path. Every group draws a different one. Remembering the shape alongside the digits gives you a second way back in when one of them fails. Spidrun draws this path for every group as you learn it.</p>

    <h2>Pass it clean three times</h2>
    <p>Getting a group right once isn't knowing it. Type it without a mistake three times in a row before you move on, and start the count again when you slip. It feels slow, and it's what makes the digits stay.</p>

    <h2>Recall from the start</h2>
    <p>Digits you can only produce in the middle of a drill aren't much use. Recite from 3.14 up to where you are, every day. When you add a new group, run into it from the one before, so the seam between them holds.</p>

    <h2>Go back to what slips</h2>
    <p>Notice where you hesitate or make mistakes, and practise those groups on their own before the next full run. A few minutes on the weak spots saves a lot of restarting.</p>

    <h2>A little every day</h2>
    <p>Ten minutes a day beats an hour once a week. Memory fades on a schedule, and short daily recall catches digits just before they go. Learn one new group a day and you'll know a thousand digits in about three months.</p>

    <h2>Other methods</h2>
    <p>A pi-em is a sentence where the length of each word is a digit. “How I want a drink, alcoholic of course, after the heavy lectures involving quantum mechanics” gives 3.14159265358979. It's a fun start and hard to stretch much further.</p>
    <p>The Major system turns each digit into a consonant sound, so a run of digits becomes a word you can picture. A memory palace places those pictures along a route through somewhere you know well, and you walk the route to recall them. Record holders combine the two to reach tens of thousands of digits.</p>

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
