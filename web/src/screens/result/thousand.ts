import { blend, css, type Rgb, rgbOf, WHITE } from "../../lib/color";
import { isCalm } from "../../lib/motion";
import { between } from "../../lib/random";
import { part, settle, smooth } from "../../lib/timeline";
import { frontAt, paintRing, paintSky, type Room, roomAround, type Sky, SPREAD } from "../../ui/spreading";

const FULL = 2 * Math.PI;
/** How long a circle takes to light up, all the way around at once, in ms. */
const LIGHTS = 420;
/** So far it turns into its place, as a part of a whole turn. */
const TURNS = 0.03;
/** How long the push of a chunk takes for each px on its way out, in ms. */
const PUSH = 0.35;
/** So far inside its place a digit starts, in px. */
const INSIDE = 22;
/** From the prop to the nearest circle, as a part of how far the prop reaches. */
const NEAR = 1.36;
/** Between two circles, as a part of how far the prop reaches, and at least so many px. */
const APART = 0.44;
const LEAST = 30;
/** The way from one digit to the next at size 1, in px. */
const ROOM = 15;
/** How clearly they are seen on their circles. */
const DIM = 0.34;
const REST = 0.2;
/** Circle by circle they get fainter: from here to here on the way to the words, and on to this much of them. */
const FADES = [0.5, 1.9] as const;
const FAINT = 0.2;
/** The outer circles rest fainter and fainter from this part of the way on, so there is no end to see. */
const ENDS = 0.55;
const RINGS = 3;
const LATER = 260;
const RING = 1500;
const SPARKS = 84;
const GOLD = "#ffc21a";
/** The room of a digit at size 1, and how much larger its picture is drawn, so the big ones stay sharp. */
const BOX = 24;
const LARGE = 1.6;

interface Place {
    circle: number;
    far: number;
    angle: number;
}

interface Spark {
    x: number;
    y: number;
    turn: number;
    size: number;
    life: number;
    color: string;
    isStar: boolean;
}

export interface Thousand {
    /** The circle of the next chunk lights up around the prop. */
    pour(): void;
    /** All of them are drawn in for `ms`. */
    gather(ms: number): void;
    /** Light runs out from the prop over the whole page. */
    burst(): void;
    stop(): void;
}

/** A circle for each chunk. All the digits have the same room on them, so the wider ones hold more. */
function placesIn(
    many: number,
    chunks: number,
    near: number,
    apart: number,
): { places: Place[]; size: number } {
    const radii = Array.from({ length: chunks }, (_, i) => near + apart * i);
    const whole = radii.reduce((sum, r) => sum + r, 0);
    let before = 0;

    const places = radii.flatMap((r, circle) => {
        const from = Math.round((many * before) / whole);
        before += r;
        const on = Math.round((many * before) / whole) - from;

        return Array.from({ length: on }, (_, i) => ({ circle, far: r, angle: (FULL * i) / on }));
    });

    return { places, size: (FULL * whole) / many / ROOM };
}

function digitPictures(ink: string, sharp: number): HTMLCanvasElement[] {
    return Array.from({ length: 10 }, (_, digit) => {
        const picture = document.createElement("canvas");
        const g = picture.getContext("2d");
        picture.width = picture.height = Math.ceil(BOX * sharp);

        if (g) {
            g.scale(sharp, sharp);
            g.font = "700 16px 'JetBrains Mono', monospace";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillStyle = ink;
            g.fillText(String(digit), BOX / 2, BOX / 2);
        }

        return picture;
    });
}

/** Every digit up to a checkpoint, in circles around `prop`. They make room for `words` once those are there. */
export function thousand(
    canvas: HTMLCanvasElement,
    prop: HTMLElement,
    words: HTMLElement,
    digits: string,
    chunks: number,
): Thousand {
    const g = canvas.getContext("2d");
    const look = getComputedStyle(canvas);
    const [page, go] = ["--bg", "--go"].map((name) => rgbOf(look.getPropertyValue(name).trim())) as [
        Rgb,
        Rgb,
    ];
    const sky: Sky = [
        [0, blend(page, go, 0.62)],
        [0.42, blend(page, go, 0.34)],
        [1, blend(page, go, 0.16)],
    ];
    const sharp = Math.min(2, devicePixelRatio || 1);
    const calm = isCalm();
    let pictures = digitPictures(look.color, LARGE * sharp);
    let room: Room = roomAround(0, 0, 1, 1);
    let reach = 0;
    let places: Place[] = [];
    let size = 1;
    /** From the middle of the prop to the words, below it or beside it. */
    let away = 1;
    /** When each chunk was poured out. */
    const poured: number[] = [];
    let gathers: { since: number; ms: number } | null = null;
    let burstAt: number | null = null;
    let sparks: Spark[] = [];
    let frame = 0;

    if (!g) {
        return { pour() {}, gather() {}, burst() {}, stop() {} };
    }

    const apart = (): number => Math.max(LEAST, reach * APART);

    const paintDigits = (now: number): void => {
        const pull = gathers && burstAt === null ? part(now - gathers.since, 0, gathers.ms) ** 2 : 0;
        const age = burstAt === null ? null : now - burstAt;
        const front = age === null ? 0 : frontAt(room.full, age);
        const clear = age === null ? 0 : smooth(part(age, 200, 1100));
        const last = reach * NEAR + apart() * chunks;

        for (const [i, { circle, far, angle }] of places.entries()) {
            const since = poured[circle];
            const value = Number(digits.charAt(i));
            const picture = pictures[value];

            if (since === undefined || !picture) {
                continue;
            }

            // A push goes out from the prop, and behind it whole circles light up.
            const out = part(now - since, far * PUSH, LIGHTS);

            if (out === 0) {
                continue;
            }

            const near =
                age === null ? 0 : Math.exp(-(((front - far) / 80) ** 2)) * (1 - part(age, SPREAD, 300));
            const pushed = poured.reduce(
                (most, one) => Math.max(most, Math.exp(-(((now - one - far * PUSH) / 90) ** 2))),
                0,
            );
            const way = settle(out);
            const r = (far - INSIDE * (1 - way)) * (1 - 0.1 * pull) + 24 * near + 5 * pushed;
            const at =
                angle + ((now / 1000) * 0.022 - FULL * TURNS * (1 - way)) * (circle % 2 === 0 ? 1 : -1);
            const [sin, cos] = [Math.sin(at), Math.cos(at)];
            const [x, y] = [room.x + r * sin, room.y - r * cos];
            const fades = 1 - clear * (1 - FAINT) * smooth(part(far / away, FADES[0], FADES[1] - FADES[0]));
            const ends = 1 - 0.8 * smooth(part(far, last * ENDS, last * (1 - ENDS)));
            const rest =
                ends *
                (age === null ? DIM + 0.4 * pull : REST + (DIM + 0.4 - REST) * (1 - part(age, 0, 1400)));
            // Bright on its way, and calm once it is in its place.
            const seen =
                (out < 1 ? DIM + 0.6 * Math.sin(Math.PI * out) : rest) * Math.min(1, out * 5) +
                0.7 * near +
                0.22 * pushed;

            if (
                fades * seen < 0.01 ||
                x < -BOX ||
                y < -BOX ||
                x > room.width + BOX ||
                y > room.height + BOX
            ) {
                continue;
            }

            const scale = size * (0.7 + 0.3 * way) * sharp;
            g.setTransform(cos * scale, sin * scale, -sin * scale, cos * scale, x * sharp, y * sharp);
            g.globalAlpha = Math.min(1, fades * seen);
            g.drawImage(picture, -BOX / 2, -BOX / 2, BOX, BOX);
        }
    };

    const paintSparks = (age: number): void => {
        const s = age / 1000;
        sparks = sparks.filter(({ life }) => s < life);

        for (const { x, y, turn, size: large, life, color, isStar } of sparks) {
            // Slowed down by the air, and then they fall.
            const slow = (1 - Math.exp(-2.4 * s)) / 2.4;
            const scale = large * sharp * (1 - (s / life) ** 3);
            g.setTransform(
                scale,
                0,
                0,
                scale,
                (room.x + x * slow) * sharp,
                (room.y + y * slow + 170 * s * s) * sharp,
            );
            g.rotate(turn * s);
            g.globalAlpha = Math.min(1, 3 * (1 - s / life));
            g.fillStyle = color;
            g.beginPath();

            if (isStar) {
                for (let i = 0; i < 8; i++) {
                    const r = i % 2 === 0 ? 9 : 2.6;
                    g.lineTo(r * Math.sin((i * Math.PI) / 4), -r * Math.cos((i * Math.PI) / 4));
                }
            } else {
                g.roundRect(-3, -5, 6, 10, 2);
            }

            g.fill();
        }
    };

    const paint = (now: number): void => {
        g.setTransform(sharp, 0, 0, sharp, 0, 0);
        g.globalAlpha = 1;
        g.clearRect(0, 0, room.width, room.height);
        const age = burstAt === null ? null : now - burstAt;

        if (age !== null) {
            paintSky(g, room, sky, frontAt(room.full, age));

            for (let i = 0; i < RINGS && !calm; i++) {
                const k = part(age, i * LATER, RING);

                if (k > 0 && k < 1) {
                    const far = reach * 0.6 + (room.full * 0.8 - reach * 0.6) * settle(k);
                    paintRing(g, room, blend(go, WHITE, 0.6), far, 20 + 40 * k, 0.5 * (1 - k) ** 1.4);
                }
            }
        }

        paintDigits(now);

        if (age !== null) {
            paintSparks(age);
        }

        g.globalAlpha = 1;
    };

    const step = (now: number): void => {
        paint(now);
        frame = requestAnimationFrame(step);
    };

    const measure = (): void => {
        const around = canvas.getBoundingClientRect();
        const [box, say] = [prop.getBoundingClientRect(), words.getBoundingClientRect()];
        canvas.width = Math.round(canvas.clientWidth * sharp);
        canvas.height = Math.round(canvas.clientHeight * sharp);
        room = roomAround(
            box.left - around.left + box.width / 2,
            box.top - around.top + box.height / 2,
            canvas.clientWidth,
            canvas.clientHeight,
        );
        reach = box.width / 2;
        away =
            say.left >= box.right
                ? say.left - around.left - room.x
                : Math.max(reach, say.top - around.top - room.y);
        ({ places, size } = placesIn(digits.length, chunks, reach * NEAR, apart()));
        paint(performance.now());
    };

    const sized = new ResizeObserver(measure);
    sized.observe(canvas);
    measure();
    // Drawn before its font was there, a digit would stay in another one.
    void document.fonts.load("700 16px 'JetBrains Mono'").then(() => {
        pictures = digitPictures(look.color, LARGE * sharp);
        paint(performance.now());
    });

    if (!calm) {
        frame = requestAnimationFrame(step);
    }

    return {
        pour() {
            poured.push(performance.now());
        },

        gather(ms) {
            gathers = { since: performance.now(), ms };
        },

        burst() {
            const now = performance.now();

            // Hurried, or without motion: whatever is missing is there.
            while (poured.length < chunks) {
                poured.push(calm ? now - 9000 : now);
            }

            burstAt = calm ? now - 9000 : now;
            const colors = [GOLD, css(blend(go, WHITE, 0.55)), "#fff", GOLD];
            sparks = calm
                ? []
                : Array.from({ length: SPARKS }, (_, i) => {
                      const angle = between(0, FULL);
                      const speed = between(0.7, 3.4) * Math.min(room.full, 620);

                      return {
                          x: speed * Math.sin(angle),
                          y: -speed * Math.cos(angle) - 160,
                          turn: between(-7, 7),
                          size: between(0.8, 1.7),
                          life: between(1.3, 2.6),
                          color: colors[i % colors.length] ?? GOLD,
                          isStar: i % 3 !== 0,
                      };
                  });

            if (calm) {
                paint(now);
            }
        },

        stop() {
            sized.disconnect();
            cancelAnimationFrame(frame);
        },
    };
}
