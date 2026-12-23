import { part, settle, smooth } from "../../lib/timeline";

const WIDTH = 360;
const HEIGHT = 232;
const CENTER = { x: 180, y: 154 };
/** Two rows of digits around Rho: the run's first 21 near him, the next 28 farther out. */
const ROWS = [
    { from: 0, to: 21, radius: 112, font: "800 20px 'JetBrains Mono', monospace", rest: 0.77 },
    { from: 21, to: 49, radius: 142, font: "700 16px 'JetBrains Mono', monospace", rest: 0.37 },
];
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
    const [text, link, dim, go] = [color("--text"), color("--link"), color("--dim"), color("--go")];
    const glow = g.createRadialGradient(CENTER.x, CENTER.y, 0, CENTER.x, CENTER.y, 151);
    glow.addColorStop(0, go);
    glow.addColorStop(1, `${go}00`);

    const drawRow = (ms: number, index: number): void => {
        const row = ROWS[index];

        if (!row) {
            return;
        }

        const shown = digits.slice(row.from, row.to);
        const last = Math.max(1, shown.length - 1);
        const step = Math.min(0.25, 4 / last);
        g.font = row.font;

        for (const [i, digit] of [...shown].entries()) {
            const along = i / last;
            const k = part(ms, 160 * index + along * (1.3 - 0.3 * along) * 760, 480);

            if (k === 0) {
                continue;
            }

            const angle = step * (i - (shown.length - 1) / 2) - 0.24 * (1 - settle(k));
            const edge = 1 - 0.86 * smooth(part(Math.abs(angle), 1.05, 1));

            g.save();
            g.translate(CENTER.x, CENTER.y);
            g.rotate(angle);
            g.globalAlpha = smooth(Math.min(1, k * 3)) * edge * (1 - (1 - row.rest) * smooth(k));
            g.fillStyle = index === 0 ? link : dim;
            g.fillText(digit, 0, -row.radius);
            // It lands bright, then cools to its own color.
            g.globalAlpha *= 1 - smooth(k);
            g.fillStyle = text;
            g.fillText(digit, 0, -row.radius);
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
        drawRow(ms, 0);
        drawRow(ms, 1);

        for (const [i, [x, y, r]] of SPARKS.entries()) {
            const k = part(ms, 950 + 85 * i, 780);
            g.globalAlpha = smooth(Math.min(1, 3 * k)) * (1 - smooth(k));
            g.fillStyle = i % 3 === 0 ? GOLD : link;
            spark(g, x, y + 32 * (1 - settle(k)), r);
        }

        g.globalAlpha = 1;
    };
}
