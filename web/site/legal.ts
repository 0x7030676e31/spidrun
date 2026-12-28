import { AUTHOR_NAME, CONTACT, LICENSES_PATH, SOURCE_URL } from "../src/lib/project";

/** Change it whenever the words below change. */
const CHANGED = "28 December 2026";
const MAIL = `<a href="mailto:${CONTACT}">${CONTACT}</a>`;

const link = (url: string, label: string): string => `<a href="${url}">${label}</a>`;
const list = (...items: string[]): string => `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;

/** Text without a tag in front becomes a paragraph. */
function part(title: string, ...blocks: string[]): string {
    const body = blocks.map((block) => (block.startsWith("<ul>") ? block : `<p>${block}</p>`));

    return `<section><h2>${title}</h2><div>${body.join("\n")}</div></section>`;
}

const page = (title: string, lead: string, ...parts: string[]): string => `<article class="prose legal">
    <h1>${title}</h1>
    <p class="lead">${lead}</p>
    <p class="dated">Last changed on ${CHANGED}</p>
    ${parts.join("\n    ")}
</article>`;

export function privacy(): string {
    return page(
        "Privacy",
        "Spidrun has no ads and no analytics. Without an account, your progress stays on your device. With one, a copy is kept online so that your other devices can have it.",
        part(
            "Who is responsible",
            `Spidrun is made by ${AUTHOR_NAME}, who is responsible for your data (the “controller” in the GDPR). “I” on this page means me. Write to ${MAIL} about anything here.`,
        ),
        part(
            "Playing without an account",
            "Your progress and settings are saved in your browser or in the Android app. They aren't sent to me. Clearing this site's data in your browser, or uninstalling the app, removes them.",
            "On Android, the app also keeps a summary of your progress on the phone for its widgets and reminders. If backup is turned on in the phone's settings, Android may keep a copy of the app's data in your Google account and bring it back when you install the app again or change phones.",
        ),
        part(
            "Playing with an account",
            "You can sign in with Google or GitHub. Firebase Authentication, a service by Google, then receives and keeps:",
            list(
                "your name, your email address if they share it, the address of your profile picture, and your ID at Google or GitHub",
                "when your account was made and when you last signed in",
                "your IP address and which browser or device you use, to keep sign-in secure",
            ),
            "Spidrun uses your name to show whose account it is, and the IDs to find your progress. It saves both on your device too, so you stay signed in. It doesn't use your email address or picture, and it never gets your password.",
            "Your progress is kept in Cloud Firestore, a database by Google. What you played on this device before signing in moves there too. It holds:",
            list(
                "your runs: when you played, in which mode, which digits, how fast you typed them, where you made mistakes or looked, and what the run earned",
                "the rewards you collected and what you bought with coins",
                "your goal, the way you group digits, your color and what Rho wears",
            ),
            "The database only lets your own account read or change this. I can reach it too, because I run the database. I look only when I need to in order to keep Spidrun working or to answer you.",
            "Data travels between your device and these services encrypted, and Google stores it encrypted.",
            "What Spidrun gets from Google or GitHub is used only as described here. It's never sold, used for ads or used to train AI.",
        ),
        part(
            "Why this is allowed",
            list(
                "Your account and the progress in it are needed to give you the account you asked for (Article 6(1)(b) of the GDPR).",
                "IP addresses and technical details are needed to deliver the site, and to protect it and the accounts from abuse. That is a legitimate interest (Article 6(1)(f)). So is answering when you write to me.",
            ),
            "You don't have to give any of this. Without an account the game is the same, but your progress isn't copied to your other devices. Your device works out from your runs what to review and when to remind you. Nothing is decided about you automatically beyond the game itself.",
        ),
        part(
            "Who else handles data",
            list(
                `<b>Google</b> runs Firebase Authentication, only in the United States, and the database, in the European Union. It works for me under its ${link("https://firebase.google.com/terms/data-processing-terms", "data processing terms")}.`,
                `<b>Cloudflare</b> delivers this website and tells the Android app about new versions. It sees your IP address, which page you ask for and which browser you use, and your browser may tell it about failed connections. It works for me under its ${link("https://www.cloudflare.com/cloudflare-customer-dpa/", "data processing terms")}.`,
                `<b>GitHub</b> hosts the Android app and the source code. It sees your IP address when you download the app or follow a link there.`,
                "<b>Proton</b> handles the emails you send me.",
            ),
            `When you sign in, you do so at Google or GitHub, under ${link("https://policies.google.com/privacy", "Google's privacy policy")} or ${link("https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement", "GitHub's privacy statement")}. Nobody else gets your data from me, unless the law demands it.`,
            "Google and Cloudflare may handle data in the United States. Both take part in the EU-U.S. Data Privacy Framework, and their terms above include the European Commission's standard contractual clauses.",
        ),
        part(
            "How long it's kept",
            list(
                "On your device: until you clear it. Signing out removes your account's progress from the device.",
                "In your account: until you delete the account. It is deleted then, and Google clears what is left from its systems and backups within 180 days.",
                "What Cloudflare logs while it delivers the site: for as long as it needs that to provide and protect its service. I keep no logs of my own.",
                "The IP addresses that Firebase Authentication logs: a few weeks, according to Google.",
                "Emails you send me: as long as it takes to deal with them.",
            ),
        ),
        part(
            "Deleting your account",
            "Open Account from your profile in Spidrun and choose Delete account. Google or GitHub asks who you are first, and then your account and all its progress are deleted. Your other devices forget it the next time they're online.",
            `If you can't get into the app, or something goes wrong on the way, write to ${MAIL} from the email address you sign in with.`,
        ),
        part(
            "Cookies and storage",
            "Spidrun sets no cookies. It uses your browser's own storage for your progress and settings, and to keep you signed in on this device until you sign out. The app needs this to work, and staying signed in is part of signing in. None of it is used to follow you around, so there is no cookie banner.",
            "The windows for signing in belong to Google and GitHub, and they use their own cookies.",
        ),
        part(
            "What you share",
            "A challenge link contains the digit you reached, the mode and the name you put on it. Anyone with the link can see them. Pictures you share are made on your device, and I don't get a copy.",
        ),
        part(
            "Your rights",
            "You can ask what data I have about you, get a copy, have it corrected or deleted, have its use limited, take it elsewhere, and object to uses based on a legitimate interest. In the app, Account has Download your data and Delete account.",
            `For anything else, write to ${MAIL}. You'll get an answer within a month. You can also complain to the data protection authority where you live, where you work or where you think something went wrong.`,
        ),
        part(
            "Children",
            "Spidrun isn't aimed at children under 13. If your child has an account and you want it gone, write to me and I'll delete it.",
        ),
        part(
            "Changes",
            "Changes appear on this page with a new date. If one changes what happens to the data in your account, the app tells you before it applies.",
        ),
    );
}

export function terms(): string {
    return page(
        "Terms",
        "Spidrun is a free game for learning the digits of pi. These are the rules for using it.",
        part(
            "Who makes it",
            `Spidrun is made by ${AUTHOR_NAME}. “I” on this page means me. You can reach me at ${MAIL}. By using Spidrun you agree to these terms.`,
        ),
        part(
            "What you need",
            "The website needs an up-to-date browser with JavaScript and storage turned on. The Android app needs Android 8 or newer. An internet connection is needed to open the website, to sign in and to sync.",
        ),
        part(
            "Your account",
            "You can play without an account. If you sign in with Google or GitHub, look after that account, because whoever can use it can also use your progress here. If you're too young to agree to terms like these where you live, ask a parent first.",
            `You can stop at any time: choose Delete account in the app. What happens to your data is on the ${link("/privacy", "privacy page")}.`,
        ),
        part(
            "Fair use",
            "Don't try to get into other people's accounts, don't overload Spidrun or the services it runs on, and don't use it for anything illegal. I may close an account that does this.",
        ),
        part(
            "Coins and rewards",
            "Coins, boosters, chests, clothes and everything else you collect are part of the game. They have no value in money, and they can't be bought, sold or exchanged for money. Prices and rewards can change.",
        ),
        part(
            "No guarantees",
            "Spidrun is free and comes as it is. It can change, have mistakes, be unavailable or end one day. If it ends, I'll try to say so in the app early enough for you to save your data. You can download a copy from your account at any time.",
            "As far as the law allows, I'm not liable for damage from using Spidrun or from not being able to use it, lost progress included. This doesn't limit liability that the law doesn't allow me to limit, such as for harm I cause on purpose, or the rights you have as a consumer.",
        ),
        part(
            "The code and the artwork",
            `The code is open source under the ${link(`${SOURCE_URL}/blob/main/LICENSE`, "MIT license")}. The name Spidrun, its logo and Rho the hamster aren't part of that license. You're welcome to share the pictures and links the app makes for you.`,
            `Spidrun also contains fonts and libraries made by others, listed with ${link(LICENSES_PATH, "their licenses")}.`,
        ),
        part(
            "Problems and complaints",
            `Write to ${MAIL} and say what went wrong. You'll get an answer within 14 days.`,
        ),
        part(
            "Changes",
            "Changes to these terms appear on this page with a new date. If an important one affects your account, the app tells you before it applies. If you don't agree with it, you can delete your account.",
        ),
    );
}
