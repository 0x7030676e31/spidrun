const GROUP = 10;
const ROW = 100;
const SECTION = 1000;

const ARROW =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';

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
        `<p class="lead">In groups of ten, a hundred to a row. The number before a row is the position of its first digit after the decimal point.</p>`,
        // Shown by its script: without one there is nothing to search with.
        `<form class="find" role="search" data-find hidden>
    <label for="find">Find a number in pi, like your birthday</label>
    <div class="field"><input id="find" name="find" inputmode="numeric" autocomplete="off" maxlength="20" placeholder="1403" /><button type="submit" class="button" data-variant="primary">Find</button><button type="button" class="button" data-step="-1" aria-label="Previous match" disabled>${ARROW}</button><button type="button" class="button" data-step="1" aria-label="Next match" disabled>${ARROW}</button></div>
    <p role="status" data-answer>Searches the first ${pi.length.toLocaleString("en-US")} digits.</p>
</form>`,
        `<nav class="jumps" aria-label="Jump to">${jumps}<button type="button" data-copy hidden>Copy all</button></nav>`,
        `<p class="three">3.</p>`,
        sections.join(""),
    ].join("\n");
}
