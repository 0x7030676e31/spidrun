const GROUP = 10;
const ROW = 100;
const SECTION = 1000;

/** The digits page's main content: `pi` holds the digits after the decimal point; `count` of them are shown. */
export function digitsBody(pi: string, count: number): string {
    const digits = pi.slice(0, count);
    const sections: string[] = [];

    for (let start = 0; start < digits.length; start += SECTION) {
        const rows: string[] = [];

        for (let row = start; row < Math.min(start + SECTION, digits.length); row += ROW) {
            const groups: string[] = [];

            for (let g = row; g < Math.min(row + ROW, digits.length); g += GROUP) {
                groups.push(`<span>${digits.slice(g, g + GROUP)}</span>`);
            }

            rows.push(
                `<li data-pos="${row + 1}"><span class="pos">${row + 1}</span><span class="groups">${groups.join(" ")}</span></li>`,
            );
        }

        const first = start + 1;
        const last = Math.min(start + SECTION, digits.length);

        sections.push(
            `<section id="from-${first}" aria-labelledby="h-${first}"><h2 id="h-${first}">Digits ${first.toLocaleString("en-US")} to ${last.toLocaleString("en-US")}</h2><ol class="rows">${rows.join("")}</ol></section>`,
        );
    }

    const jumps = sections
        .map((_, i) => {
            const first = i * SECTION + 1;

            return `<a href="#from-${first}">${first.toLocaleString("en-US")}</a>`;
        })
        .join("");

    return [
        `<h1>The first ${count.toLocaleString("en-US")} digits of pi</h1>`,
        `<p class="lead">Pi to ${count.toLocaleString("en-US")} decimal places, in groups of ten with a hundred to a row. The number at the start of each row is the position of its first digit, counted from the first digit after the decimal point.</p>`,
        `<nav class="jumps" aria-label="Jump to">${jumps}</nav>`,
        `<p class="three">3.</p>`,
        sections.join(""),
    ].join("\n");
}
