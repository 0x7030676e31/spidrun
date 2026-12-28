import { KEYS } from "../src/lib/keypadPath";
import { APK_URL, SOURCE_URL } from "../src/lib/project";
import { FRONT } from "../src/lib/welcome";
import { digitsBody } from "./digits";
import { APP_ICON, chunkFigure, pathFigure, rho, runFigure, weekFigure } from "./figures";
import { privacy, terms } from "./legal";
import { PAGES } from "./pages";
import { around } from "./search";
import { TRIAL } from "./trial";

export type PageName = keyof typeof PAGES;

const DIGITS_SHOWN = 10_000;
/** Skips the welcome, for someone who already pressed Start on another page. */
const START = "/?start";
/** The same, straight to where one signs in. */
const SIGN_IN = "/?signin";
/** Starts the app from the welcome. A guest who was here before goes on where they were. */
const START_BUTTON =
    '<button type="button" class="button" data-variant="primary" data-welcome-start><span data-for="new">Start learning</span><span data-for="back">Continue</span></button>';

const NAV = [
    { path: PAGES.guide.path, label: "How to memorize pi" },
    { path: PAGES.digits.path, label: "Digits of pi" },
];

const LEGAL = [
    { path: PAGES.privacy.path, label: "Privacy" },
    { path: PAGES.terms.path, label: "Terms" },
];

function linksTo(pages: typeof NAV, current: string): string {
    return pages
        .map(({ path, label }) =>
            path === current
                ? `<a href="${path}" aria-current="page">${label}</a>`
                : `<a href="${path}">${label}</a>`,
        )
        .join("");
}

function frame(current: string, main: string): string {
    return `<header class="bar">
    <a class="wordmark" href="${FRONT}" aria-label="Spidrun home"><img src="/favicon.svg" width="36" height="36" alt="" /><span>s<span class="pi">pi</span>drun</span></a>
    <nav aria-label="Pages">${linksTo(NAV, current)}<a class="enter" data-only="guest" href="${SIGN_IN}">Sign in</a><a class="enter" data-only="member" href="${START}">Open the app</a></nav>
</header>
<main class="page">
${main}
</main>
<footer class="foot">
    <p>Spidrun is free and open source.</p>
    <nav aria-label="About Spidrun">${linksTo(LEGAL, current)}<a href="${SOURCE_URL}">Source on GitHub</a></nav>
</footer>`;
}

const group = (pi: string, index: number): string => pi.slice(index * 5, index * 5 + 5);

/** The path of each of the first `count` groups of five. */
function shapes(pi: string, count: number): string {
    const items = Array.from({ length: count }, (_, i) => group(pi, i)).map(
        (digits) => `<li>${pathFigure(digits)}<span>${digits}</span></li>`,
    );

    return `<ol class="shapes">${items.join("")}</ol>`;
}

function trial(): string {
    const cells = [...TRIAL].map(
        (_, i) => `<i data-is="${i < 5 ? "ahead" : "later"}">${i < 5 ? TRIAL[i] : ""}</i>`,
    );
    const keys = KEYS.map(
        (digit) => `<button type="button" data-digit="${digit}"><span>${digit}</span></button>`,
    );

    return `<section class="try" data-try aria-label="Try the first digits">
        <span class="friend">${rho("happy")}${rho("cheer")}</span>
        <p class="tape" data-tape data-short aria-hidden="true"><b>3.</b><span>${cells.slice(0, 5).join("")}</span><span>${cells.slice(5).join("")}</span></p>
        <div class="say"><p data-say role="status">Follow the path</p><button type="button" class="button" data-next hidden>Next five</button><button type="button" class="button" data-variant="primary" data-welcome-start hidden>Keep going</button></div>
        <div class="pad">${keys.join("")}<svg data-lead viewBox="0 0 236 314" aria-hidden="true"></svg></div>
    </section>`;
}

function welcome(pi: string): string {
    return `<div class="hero">
    <div class="pitch">
        <h1>Learn the digits of pi, a few each day</h1>
        <p class="lead">Follow the path on the keypad, then type the digits back from memory. Try the first five here.</p>
        <div class="actions">
            ${START_BUTTON}
            <a href="${APK_URL}">Get the Android app</a>
        </div>
        <p class="note" data-only="guest">Free, and you don't need an account.</p>
    </div>
    ${trial()}
</div>
<section class="band" aria-labelledby="shapes">
    <h2 id="shapes">Every group of five has its own shape</h2>
    <p>These are the first 25. When a digit slips your mind, the way your finger moves often brings it back.</p>
    ${shapes(pi, 5)}
</section>
<section class="points" aria-label="How it works">
    <div>
        <div class="plate">${chunkFigure(8)}</div>
        <h2>Learn a hundred at a time</h2>
        <p>Each chunk is 100 digits in four sections. A group is learned once you type it from memory without a mistake. If fives don't suit you, group the digits your own way.</p>
    </div>
    <div>
        <div class="plate">${runFigure(pi)}</div>
        <h2>See how far you get</h2>
        <p>A ranked run starts at the first digit and gives you three lives. Your third mistake ends it, and the digit you reached is your score.</p>
    </div>
    <div>
        <div class="plate">${weekFigure(4)}</div>
        <h2>Keep the streak going</h2>
        <p>A lesson or the day's goal keeps your streak. The goal is half your best recent run, so it grows as you do.</p>
    </div>
</section>
<section class="end" aria-labelledby="end">
    ${APP_ICON}
    <div>
        <h2 id="end">In your browser and on Android</h2>
        <p>The Android app adds home screen widgets and reminders, and works without a connection.</p>
    </div>
    <div class="actions">
        ${START_BUTTON}
        <a href="${APK_URL}">Get the Android app</a>
    </div>
</section>`;
}

function step(title: string, text: string, figure: string): string {
    return `<section class="step"><div><h2>${title}</h2><p>${text}</p></div><figure>${figure}</figure></section>`;
}

function guide(pi: string): string {
    const [a, b] = [group(pi, 0), group(pi, 1)];

    return `<article class="prose">
    <h1>How to memorize pi</h1>
    <p class="lead">You don't need an unusual memory to learn hundreds of digits of pi. Learn small groups, type them back from memory, and recite from the beginning often. Spidrun is built around this method, but it works without an app too.</p>

    ${step(
        "1. Split the digits into small groups",
        "Five digits are short enough to hold in your head while you repeat them. Five groups make a section of 25, and four sections make a chunk of 100. If some digits already look like a year or a phone number to you, group them that way instead.",
        `${chunkFigure(5)}<figcaption>One chunk is 100 digits. The first section of 25 is learned here.</figcaption>`,
    )}
    ${step(
        "2. Learn the shape on the keypad",
        "Typing a group moves your finger along a path, and different groups make different paths. When a digit slips your mind, the path often brings it back. Use the same keypad layout every time.",
        `${shapes(pi, 3)}<figcaption>The ring is where you start, the full dot is where you end.</figcaption>`,
    )}
    ${step(
        "3. Hide the digits and type them back",
        "Reading a group again feels like learning, but recalling it is what makes it stick. Cover the digits and type them from memory. If you make a mistake, look at the right digit, then do the whole group again.",
        `<p class="slots" aria-hidden="true">${[...a].map((digit, i) => `<i>${i < 3 ? digit : ""}</i>`).join("")}</p>`,
    )}
    ${step(
        "4. Join each group to the ones before it",
        "Pi is one long line, so the joins matter as much as the groups. Learn one group, then the next, then both together before you add a third.",
        `<ol class="stages"><li><span>First</span><b>${a}</b></li><li><span>Then</span><b>${b}</b></li><li><span>Then both</span><b>${a} ${b}</b></li></ol>`,
    )}
    ${step(
        "5. Recite from the start",
        "Once a day, go from 3.14 to the end of what you know. Note where you go wrong or hesitate, and practice those groups on their own before the next time.",
        runFigure(pi),
    )}
    ${step(
        "6. Do a little every day",
        "Ten minutes a day works better than an hour once a week, because you come back to the digits before you forget them. At five new digits a day you'd know 100 in 20 days and 1,000 in 200.",
        weekFigure(4),
    )}

    <h2>Other methods</h2>
    <p>A pi-em is a sentence in which each word's length is a digit. “How I want a drink, alcoholic of course, after the heavy lectures involving quantum mechanics” gives 3.14159265358979. It's hard to extend much further than that.</p>
    <p>The Major system turns each digit into a consonant sound, so a run of digits becomes a word you can picture. A memory palace places those pictures along a route through a place you know well, and you walk the route to recall them. Memory competitors combine the two to learn tens of thousands of digits.</p>
</article>
${next("Try it with the first five digits", `<a class="button" data-variant="primary" href="${START}">Start learning</a><a href="${PAGES.digits.path}">See the first 10,000 digits</a>`)}`;
}

function next(title: string, actions: string): string {
    return `<section class="end">
    ${rho("running")}
    <div><h2>${title}</h2></div>
    <div class="actions">${actions}</div>
</section>`;
}

function notFound(pi: string): string {
    const position = pi.indexOf("404") + 1;
    const [before, match, after] = around(pi, position, 3, 7);

    return `<section class="lost">
    ${rho("waving")}
    <h1>Page not found</h1>
    <p class="lead">There's no page at this address. There is a 404 in pi, though, at digit ${position.toLocaleString("en-US")}.</p>
    <p class="found" aria-hidden="true">${before}<mark>${match}</mark>${after}</p>
    <div class="actions"><a class="button" data-variant="primary" href="/">Go to Spidrun</a><a href="${PAGES.digits.path}?find=404">See it in the digits</a></div>
</section>`;
}

/** The visible content of a page, with the shared header and footer. `pi` holds the digits after the decimal point. */
export function pageBody(name: PageName, pi: string): string {
    const page = PAGES[name];

    switch (name) {
        case "home":
            return frame(page.path, welcome(pi));
        case "digits":
            return frame(
                page.path,
                `<div class="digits">${digitsBody(pi, DIGITS_SHOWN)}</div>
${next("How many can you learn?", `<a class="button" data-variant="primary" href="${START}">Start learning</a><a href="${PAGES.guide.path}">How to memorize pi</a>`)}`,
            );
        case "guide":
            return frame(page.path, guide(pi));
        case "privacy":
            return frame(page.path, privacy());
        case "terms":
            return frame(page.path, terms());
        case "notFound":
            return frame(page.path, notFound(pi));
    }
}
