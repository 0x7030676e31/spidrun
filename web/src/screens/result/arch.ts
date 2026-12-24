import { part, settle, smooth } from "../../lib/timeline";

const WIDTH = 360;
const HEIGHT = 232;
const CENTER = { x: 180, y: 154 };
/** Two rows of digits around Rho: the last ones reached near him, those before them farther out. */
const NEAR = { holds: 17, radius: 112, font: "800 20px 'JetBrains Mono', monospace", rest: 0.77 };
const FAR = { holds: 28, radius: 142, font: "700 16px 'JetBrains Mono', monospace", rest: 0.37 };
/** The last digit is larger, and lands together with the number under it. */
const LAST = { font: "900 27px 'JetBrains Mono', monospace", at: 1120 };
/** More digits than the two rows hold are never drawn. */
export const DRAWN = NEAR.holds + FAR.holds;
const SPARKS = [
    [94, 143, 10],
    [251, 91, 8],
    [83, 171, 5],
    [274, 157, 10],
    [107, 95, 5],
    [261, 192, 5],
] as const;
const GOLD = "#ffc21a";

function spark(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    g.beginPath();
    g.moveTo(x, y - r);
    g.quadraticCurveTo(x + r * 0.12, y - r * 0.16, x + r * 0.8, y);
    g.quadraticCurveTo(x + r * 0.12, y + r * 0.16, x, y + r);
    g.quadraticCurveTo(x - r * 0.12, y + r * 0.16, x - r * 0.8, y);
    g.quadraticCurveTo(x - r * 0.12, y - r * 0.16, x, y - r);
    g.fill();
}

/** The digits of a run sweeping in around Rho. Returns what draws one moment of it. */
export function arch(canvas: HTMLCanvasElement, digits: string): (ms: number) => void {
    const g = canvas.getContext("2d");

    if (!g) {
        return () => {};
    }

    const sharp = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * sharp);
    canvas.height = Math.round(canvas.clientHeight * sharp);
    g.scale(canvas.width / WIDTH, canvas.width / WIDTH);
    g.textAlign = "center";
    g.textBaseline = "middle";

    const style = getComputedStyle(canvas);
    const color = (name: string): string => style.getPropertyValue(name).trim();
    const [text, link, dim] = [color("--text"), color("--link"), color("--dim")];
    const [go, gold] = [color("--go"), color("--gold")];
    const glow = g.createRadialGradient(CENTER.x, CENTER.y, 0, CENTER.x, CENTER.y, 151);
    glow.addColorStop(0, go);
    glow.addColorStop(1, `${go}00`);

    /** `isLast` for the row that ends with the last digit. Digits fade towards the ends of a row, but never there. */
    const drawRow = (ms: number, shown: string, row: typeof NEAR, start: number, isLast: boolean): void => {
        const end = shown.length - 1;
        const step = Math.min(0.2, 3.7 / Math.max(1, end));

        for (const [i, digit] of [...shown].entries()) {
            const isIt = isLast && i === end;
            const along = i / Math.max(1, end);
            const k = part(ms, isIt ? LAST.at : start + along * (1.3 - 0.3 * along) * 700, 480);

            if (k === 0) {
                continue;
            }

            const angle = step * (i - end / 2) + (isIt ? 0.04 : 0);
            const far = isLast ? -angle : Math.abs(angle);

            g.save();
            g.translate(CENTER.x, CENTER.y);
            const turn = angle - 0.24 * (1 - settle(k));
            g.translate(row.radius * Math.sin(turn), -row.radius * Math.cos(turn));

            // The last one stands upright, so it can be read wherever the row ends.
            if (!isIt) {
                g.rotate(turn);
            }

            g.font = isIt ? LAST.font : row.font;
            g.globalAlpha =
                smooth(Math.min(1, k * 3)) *
                (1 - 0.86 * smooth(part(far, 0.75, 1))) *
                (isIt ? 1 : 1 - (1 - row.rest) * smooth(k));
            g.fillStyle = isIt ? gold : isLast ? link : dim;
            g.fillText(digit, 0, 0);
            // It lands bright, then cools to its own color.
            g.globalAlpha *= 1 - smooth(k);
            g.fillStyle = text;
            g.fillText(digit, 0, 0);
            g.restore();
        }
    };

    return (ms) => {
        g.clearRect(0, 0, WIDTH, HEIGHT);
        g.save();
        g.globalAlpha = smooth(part(ms, 150, 1000)) * (0.34 - 0.21 * smooth(part(ms, 1150, 750)));
        g.fillStyle = glow;
        g.scale(1, 0.75);
        g.fillRect(0, 0, WIDTH, HEIGHT / 0.75);
        g.restore();
        drawRow(ms, digits.slice(0, -NEAR.holds), FAR, 0, false);
        drawRow(ms, digits.slice(-NEAR.holds), NEAR, 260, true);

        for (const [i, [x, y, r]] of SPARKS.entries()) {
            const k = part(ms, 950 + 85 * i, 780);
            g.globalAlpha = smooth(Math.min(1, 3 * k)) * (1 - smooth(k));
            g.fillStyle = i % 3 === 0 ? GOLD : link;
            spark(g, x, y + 32 * (1 - settle(k)), r);
        }

        g.globalAlpha = 1;
    };
}
