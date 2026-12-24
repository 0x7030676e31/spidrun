import type { Tier } from "@spidrun/core";

import { blend, css, type Rgb, rgbOf, WHITE } from "../../lib/color";
import { isCalm, wait } from "../../lib/motion";
import { between } from "../../lib/random";
import { smooth } from "../../lib/timeline";
import { CHEST_COLORS, CHEST_PATHS, type ChestColors, CROWN } from "../../ui/chestArt";
import { CHEST_LIGHT } from "./looks";

type Point = readonly [x: number, y: number];
type Inks = Record<keyof ChestColors, Rgb>;

const inksOf = (tier: Tier): Inks => {
    const { edge, body, band, lid, star } = CHEST_COLORS[tier];

    return { edge: rgbOf(edge), body: rgbOf(body), band: rgbOf(band), lid: rgbOf(lid), star: rgbOf(star) };
};

const NIGHT: Rgb = [16, 10, 8];
const DUST = ["#ffe9a8", "#ffc21a"] as const;

/** A chest is 120 by 100 in its own drawing. This is where the lid turns, how deep it is and how far it opens. */
const WIDE = 120;
const HINGE = 38;
const LID_DEEP = 44;
const LID_OPEN = 1.93;
const FLOOR = 89;
/** The lid from the side: how far from the hinge and how high above its rim. */
const LID_SIDE: readonly Point[] = [
    [0, 12],
    [8, 24],
    [15, 27],
    [22, 28],
    [30, 26.5],
    [37, 22],
    [LID_DEEP, 12],
    [LID_DEEP, 0],
];
/** From here on its underside is seen. */
const LID_TURNED = Math.atan(0.34 / 0.94);
/** Its highest point when it is shut. */
const LID_TOP: Point = [22, 28];
/** The height of a point of that side when the lid is open by `angle`, seen a little from above. */
const lidAt = (angle: number, [p, q]: Point): number =>
    HINGE -
    (p * Math.sin(angle) + q * Math.cos(angle)) * 0.94 +
    (p * Math.cos(angle) - q * Math.sin(angle)) * 0.34;
const topOf = (angle: number): number => Math.min(...LID_SIDE.map((point) => lidAt(angle, point)));

/** Where each coin of the pile lies: across, up and how it is turned. */
const PILE: readonly (readonly [number, number, number])[] = [
    [27, 47, -0.4],
    [40, 45.5, 0.3],
    [52, 46.5, -0.2],
    [65, 45, 0.5],
    [78, 46, -0.3],
    [92, 47, 0.2],
    [33, 51, 0.5],
    [46, 50, -0.4],
    [59, 51, 0.1],
    [72, 50, -0.5],
    [86, 51, 0.4],
    [21, 52, 0.2],
    [99, 52, -0.2],
];

/** How far it sinks until the front of the chest hides all of it. */
const PILE_DEEP = 20;

/** The lid is up and the light is out before the first coin flies, in ms. */
export const COINS_AFTER = 380;

const COIN = 96;

/** The coin as a picture; turning a vector drawing anew for every coin is slow. */
function coinPicture(): HTMLCanvasElement {
    const picture = document.createElement("canvas");
    const c = picture.getContext("2d");
    picture.width = picture.height = COIN;

    if (c) {
        c.scale(COIN / 24, COIN / 24);
        c.fillStyle = "#dc8a00";
        c.beginPath();
        c.arc(12, 13, 9.6, 0, 7);
        c.fill();
        c.fillStyle = "#ffc42e";
        c.beginPath();
        c.arc(12, 11.2, 9.6, 0, 7);
        c.fill();
        c.strokeStyle = "#dc8a00";
        c.lineWidth = 2;
        c.lineCap = "round";
        c.stroke(
            new Path2D("M7.6 9.4Q8 8.2 9.6 8.2H16.2M10.2 8.6Q10.2 12.6 8.9 14.4M13.9 8.6V12.7Q14 14.7 16 14"),
        );
    }

    return picture;
}

function shapes() {
    return {
        lid: new Path2D(CHEST_PATHS.lid),
        bands: new Path2D(CHEST_PATHS.bands),
        crown: new Path2D(CHEST_PATHS.crown),
        wings: new Path2D(CHEST_PATHS.wings),
        star: new Path2D(CHEST_PATHS.star),
        rivets: new Path2D(CHEST_PATHS.rivets),
        low: new Path2D("M14 52H106V74A15 15 0 0 1 91 89H29A15 15 0 0 1 14 74Z"),
        front: new Path2D("M14 52H106V68A15 15 0 0 1 91 83H29A15 15 0 0 1 14 68Z"),
        back: new Path2D("M20 37H100Q106 37 106 43V60H14V43Q14 37 20 37Z"),
        inside: new Path2D("M23 40H97Q102 40 102 45V60H18V45Q18 40 23 40Z"),
    };
}

/** One coin on its way to the counter. */
interface Coin {
    /** Seconds since it left; below 0 it still waits. */
    t: number;
    long: number;
    from: Point;
    x: number;
    y: number;
    vx: number;
    vy: number;
    wide: number;
    /** Still behind the front of the chest. */
    inside: boolean;
    size: number;
    width: number;
    turn: number;
    spin: number;
    tilt: number;
    roll: number;
}

interface Look {
    kind: Tier;
    ink: Inks;
    /** How much of it is there, from the floor up. */
    shown: number;
}

interface Spark {
    x: number;
    y: number;
    vx: number;
    vy: number;
    t: number;
    life: number;
    size: number;
    spin: number;
    isStar: boolean;
    /** Floats up instead of falling. */
    drifts: boolean;
    color: string;
}

const GRAVITY = 2300;

/** A better chest climbs over the old one in this many seconds, from below its floor to above its crown. */
const CLIMB = 0.36;
const CLIMBS_FROM = 96;
const CLIMBS_TO = -40;
const climbedTo = (shown: number): number => CLIMBS_FROM + (CLIMBS_TO - CLIMBS_FROM) * smooth(shown);

function drawSpeck(c: CanvasRenderingContext2D, isStar: boolean): void {
    c.beginPath();

    if (isStar) {
        for (let i = 0; i < 8; i++) {
            const r = i % 2 === 0 ? 8 : 2.2;
            c.lineTo(r * Math.sin((i * Math.PI) / 4), -r * Math.cos((i * Math.PI) / 4));
        }
    } else {
        c.arc(0, 0, 4, 0, 7);
    }

    c.fill();
}

export interface ChestScene {
    /** The tap after `before` others: down at once, then a hop with the lid knocking. */
    tap(before: number): void;
    /** Turns into a better chest in the middle of whatever it is doing. */
    better(tier: Tier): void;
    /** Changes its color without a word about it. */
    turn(tier: Tier): void;
    /** Throws it open and sends coins to `into`. Resolves with the last of them. */
    open(coins: number, into: () => Point, land: () => void): Promise<void>;
    /** Where things come out of it, on the screen. */
    mouth(): Point;
    /** Off to the left, so the next one can come in from the right. */
    leave(): Promise<void>;
    stop(): void;
}

/**
 * The chest and all that comes out of it, drawn on one canvas. Taps push springs instead of starting set motions, so every
 * tap answers at once however fast they come, and coins can rise from behind its front. `prop` is the box it stands in.
 */
export function chestScene(
    canvas: HTMLCanvasElement,
    prop: HTMLElement,
    tier: Tier,
    followsAnother: boolean,
): ChestScene {
    const c = canvas.getContext("2d");
    const calm = isCalm();
    const coinArt = coinPicture();
    const shape = shapes();

    if (!c) {
        return {
            tap() {},
            better() {},
            turn() {},
            open: () => Promise.resolve(),
            mouth: () => [0, 0],
            leave: () => Promise.resolve(),
            stop() {},
        };
    }

    let [scale, left, top, sharp, wide] = [1, 0, 0, 1, 0];
    /** What it is, and above that what it turns into: each look climbs over the one before it. */
    let looks: Look[] = [{ kind: tier, ink: inksOf(tier), shown: 1 }];
    let [{ kind, ink }] = looks as [Look];
    let flash = 0;

    // Where each part is and how fast it goes. `squash` is of the whole chest, `drop` of the star on its front.
    let [squash, squashing] = [0, 0];
    let [lean, leaning] = [0, 0];
    let [lift, lifting] = [calm || followsAnother ? 0 : 74, 0];
    let [lid, lidding] = [0, 0];
    let [drop, dropping] = [0, 0];
    let [side, sliding] = [!calm && followsAnother ? innerWidth * 0.75 : 0, 0];
    let seen = calm || followsAnother ? 1 : 0;
    let light = 0;
    let pile = 1;

    let isOpen = false;
    let isLeaving = false;
    let dust = 0;
    let hops: { after: number; go: () => void }[] = [];
    let coins: Coin[] = [];
    let sparks: Spark[] = [];
    let landed = (): void => {};
    let frame = 0;

    const tone = (part: keyof Inks): string => css(blend(ink[part], WHITE, flash));
    const deep = (): string => css(blend(ink.edge, NIGHT, 0.72));
    const inner = (): Rgb => rgbOf(CHEST_LIGHT[kind].inside);
    /** From the drawing to the screen, without its hops and squashes. */
    const spot = (x: number, y: number): Point => [left + side + x * scale, top + y * scale];

    const spark = (many: number, [x, y]: Point, power: number): void => {
        for (let i = 0; i < many; i++) {
            const angle = between(-Math.PI, 0);
            const speed = power * between(0.4, 1);

            sparks.push({
                x: x + between(-46, 46) * scale,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                t: 0,
                life: between(0.45, 0.95),
                size: between(0.6, 1.3),
                spin: between(-5, 5),
                isStar: i % 2 === 0,
                drifts: false,
                color: [CHEST_LIGHT[kind].shine, "#fff", "#ffc21a"][i % 3] ?? "#fff",
            });
        }
    };

    const slide = (dt: number): void => {
        if (isLeaving) {
            sliding -= 5200 * dt;
            side += sliding * dt;
            leaning += 9 * dt;
            return;
        }

        if (side === 0 && sliding === 0) {
            return;
        }

        // It slides in, leans with the stop, and stands.
        const push = -150 * side - 21 * sliding;
        sliding += push * dt;
        side += sliding * dt;
        leaning += push * 0.0016 * dt;

        if (Math.abs(side) + Math.abs(sliding) < 0.4) {
            side = sliding = 0;
        }
    };

    const fall = (dt: number): void => {
        if (lift <= 0 && lifting <= 0) {
            return;
        }

        lifting -= 2600 * dt;
        lift += lifting * dt;

        if (lift <= 0) {
            const hit = Math.abs(lifting);
            lift = lifting = 0;
            squashing -= Math.min(9, hit * 0.014);
            lidding += isOpen ? 0 : Math.min(4, hit * 0.006);
        }
    };

    const swing = (dt: number): void => {
        if (isOpen) {
            lidding += (150 * (LID_OPEN - lid) - 14 * lidding) * dt;
            lid += lidding * dt;
            return;
        }

        lidding -= 46 * dt;
        lid += lidding * dt;

        if (lid <= 0) {
            lid = 0;
            lidding = lidding < -1.2 ? -lidding * 0.32 : 0;
        }
    };

    const move = (dt: number): void => {
        seen = Math.min(1, seen + dt * 9);
        slide(dt);
        fall(dt);
        squashing += (-640 * squash - 19 * squashing) * dt;
        squash = Math.max(-0.3, Math.min(0.3, squash + squashing * dt));
        leaning += (-460 * lean - 15 * leaning) * dt;
        lean += leaning * dt;
        swing(dt);
        dropping += (210 * ((isOpen ? 11 : 0) - drop) - 15 * dropping) * dt;
        drop += dropping * dt;
    };

    const whole = (): void => c.setTransform(sharp, 0, 0, sharp, 0, 0);
    const pose = (): void => {
        whole();
        c.translate(left + side + (WIDE / 2) * scale, top + FLOOR * scale - lift);
        c.rotate(lean);
        c.scale(scale * (1 - squash * 0.62), scale * (1 + squash));
        c.translate(-WIDE / 2, -FLOOR);
    };
    const fill = (color: string | CanvasGradient, path: Path2D): void => {
        c.fillStyle = color;
        c.fill(path);
    };
    const round = (
        color: string | CanvasGradient,
        [x, y]: Point,
        [w, h]: Point,
        radii: number | number[],
    ): void => {
        c.fillStyle = color;
        c.beginPath();
        c.roundRect(x, y, w, h, radii);
        c.fill();
    };

    /** The crown stands a little over the edge of the shut lid, and goes down behind it while the lid turns back. */
    const paintCrown = (): void => {
        const high = 0.94 * Math.cos(lid) + 0.34 * Math.sin(lid);

        if (kind !== "crown" || high < 0.03) {
            return;
        }

        c.save();
        c.translate(0, lidAt(lid, LID_TOP) + 7 * Math.max(0, 1 - lid / LID_TURNED));
        c.scale(1, high);
        c.translate(0, -26);
        fill(CROWN.gold, shape.crown);
        round(CROWN.rim, [44, 21], [32, 5], 2);
        c.restore();
    };

    /** The lid from its underside: one piece from its highest edge down to the hinge, with its bands over the front. */
    const paintRaised = (rim: number, highest: number): void => {
        const wall = Math.max(0, rim - highest);
        const r = 15 + 8 * Math.min(1, wall / 28);
        const lidShape = new Path2D();
        paintCrown();
        lidShape.roundRect(10, highest, 100, HINGE + 3 - highest, [r, r, 6, 6]);
        fill(tone("lid"), lidShape);

        if (wall > 0.5) {
            c.save();
            c.clip(lidShape);
            c.translate(0, rim);
            c.scale(1, wall / 34);
            c.translate(0, -53);
            fill(tone("band"), shape.bands);
            c.restore();
        }
    };

    /** The inside of the lid, from its rim down to the hinge. */
    const paintLining = (rim: number): void => {
        const high = HINGE + 3 - rim;
        const r = Math.min(15, high * 0.6);
        const corners = [r * 0.7, r * 0.7, 0, 0];

        if (high < 10) {
            return;
        }

        const shade = c.createLinearGradient(0, rim, 0, HINGE);
        shade.addColorStop(0, tone("edge"));
        shade.addColorStop(1, deep());
        round(shade, [16, rim + 5], [88, high - 5], corners);

        c.save();
        c.globalAlpha *= 0.3;
        c.fillStyle = tone("band");
        c.fillRect(25, rim + 5, 8, high - 5);
        c.fillRect(87, rim + 5, 8, high - 5);
        c.restore();

        // Lit from below, strongest at the hinge.
        const glow = c.createLinearGradient(0, rim + 5, 0, HINGE + 3);
        glow.addColorStop(0, css(inner(), 0.08 * light));
        glow.addColorStop(1, css(inner(), 0.62 * light));
        round(glow, [16, rim + 5], [88, high - 5], corners);
    };

    const paintLid = (rim: number, highest: number): void => {
        const k = (rim - highest) / (53 - topOf(0));

        c.save();
        c.translate(0, rim);
        c.scale(1, k);
        c.translate(0, -53);
        fill(tone("lid"), shape.lid);
        fill(tone("band"), shape.bands);
        c.restore();
        paintCrown();
    };

    const paintGold = (): void => {
        const glow = c.createLinearGradient(0, 38, 0, 56);
        glow.addColorStop(0, css(inner(), 0.1 + 0.62 * light));
        glow.addColorStop(1, css(inner(), 0.3 + 0.4 * light));

        c.save();
        c.clip(shape.inside);
        c.fillStyle = glow;
        c.fillRect(14, 36, 92, 26);

        for (const [x, y, turn] of pile > 0 ? PILE : []) {
            c.save();
            c.translate(x, y + (1 - pile) * PILE_DEEP);
            c.rotate(turn);
            c.drawImage(coinArt, -8, -8, 16, 16);
            c.restore();
        }

        c.restore();
    };

    const paintFront = (): void => {
        fill(tone("edge"), shape.low);
        fill(tone("body"), shape.front);
        c.fillStyle = tone("band");
        c.fillRect(24, 56, 9, 27);
        c.fillRect(87, 56, 9, 27);
        c.fillStyle = tone("edge");
        c.fillRect(14, 52, 92, 5);

        if (lid > 0.02) {
            round(tone("lid"), [12, 50.5], [96, 5.5], 2.75);
        }

        c.save();
        c.globalAlpha *= 0.4;
        c.strokeStyle = tone("edge");
        c.lineWidth = 2;
        c.lineCap = "round";
        c.stroke(shape.rivets);
        c.restore();
    };

    const paintStar = (): void => {
        c.save();
        c.translate(0, drop);
        fill(tone("star"), shape.wings);

        for (const [part, y] of [
            ["edge", 56],
            ["star", 53],
        ] as const) {
            c.fillStyle = tone(part);
            c.beginPath();
            c.arc(60, y, 16, 0, 7);
            c.fill();
        }

        c.translate(60, 52);
        c.scale(0.9, 0.9);
        fill(tone("edge"), shape.star);
        c.restore();
    };

    /** A coin gets narrow as it turns, with its darker side showing on one edge. */
    const paintCoin = ({ x, y, width, turn, tilt }: Coin): void => {
        const flat = Math.abs(Math.cos(turn));
        c.save();
        c.translate(x, y);
        c.rotate(tilt);
        c.fillStyle = "#b96f00";
        c.beginPath();
        c.ellipse(
            Math.sin(turn) * 0.1 * width,
            0.02 * width,
            0.4 * width * Math.max(0.14, flat),
            0.4 * width,
            0,
            0,
            7,
        );
        c.fill();
        c.scale(Math.max(0.1, flat), 1);
        c.drawImage(coinArt, -width / 2, -width / 2, width, width);
        c.restore();
    };

    const paintSpark = ({ x, y, t, life, size, spin, isStar, drifts, color }: Spark): void => {
        const k = t / life;
        c.save();
        c.globalAlpha = Math.min(1, 1.8 * (1 - k), drifts ? 5 * k : 1);
        c.fillStyle = color;
        c.translate(x, y);
        c.rotate(spin * k);
        c.scale(size * (1 - k * 0.5), size * (1 - k * 0.5));
        drawSpeck(c, isStar);
        c.restore();
    };

    const paintChest = (): void => {
        const rim = lidAt(lid, [LID_DEEP, 0]);
        const highest = topOf(lid);
        const isBehind = rim < HINGE;

        if (isBehind) {
            paintRaised(rim, highest);
            paintLining(rim);
        }

        fill(tone("body"), shape.back);
        fill(deep(), shape.inside);

        if (lid > 0.02) {
            paintGold();
        }

        whole();
        coins.filter((coin) => coin.inside && coin.t >= 0).forEach(paintCoin);
        pose();
        paintFront();

        if (!isBehind) {
            paintLid(rim, highest);
        }

        paintStar();
    };

    /** A line of light on the chest where the new look meets the old one. */
    const paintClimb = (shown: number): void => {
        const at = climbedTo(shown);
        const line = c.createLinearGradient(0, at - 12, 0, at + 34);
        line.addColorStop(0, css(WHITE, 0));
        line.addColorStop(0.26, css(WHITE, 0.95));
        line.addColorStop(1, css(WHITE, 0));
        c.save();
        c.globalCompositeOperation = "source-atop";
        c.fillStyle = line;
        c.fillRect(-20, at - 12, WIDE + 40, 46);
        c.restore();
    };

    const paint = (): void => {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, canvas.width, canvas.height);

        whole();
        const [x, y] = spot(WIDE / 2, FLOOR + 1);
        c.globalAlpha = 0.2 * seen * (1 - Math.min(0.6, lift / 120));
        c.fillStyle = "#000";
        c.beginPath();
        c.ellipse(x, y, (44 - lift * 0.12) * scale, 5 * scale, 0, 0, 7);
        c.fill();
        c.globalAlpha = seen;

        for (const look of looks) {
            ({ kind, ink } = look);
            pose();
            c.save();

            if (look.shown < 1) {
                const at = climbedTo(look.shown);
                c.beginPath();
                c.rect(-60, at, WIDE + 120, CLIMBS_FROM + 20 - at);
                c.clip();
            }

            paintChest();
            c.restore();
        }

        for (const { shown } of looks) {
            if (shown < 1) {
                pose();
                paintClimb(shown);
            }
        }

        whole();
        coins.filter((coin) => !coin.inside).forEach(paintCoin);
        sparks.forEach(paintSpark);
        c.globalAlpha = 1;
    };

    const moveCoins = (dt: number): void => {
        const [, rim] = spot(0, 50);

        for (const coin of coins) {
            coin.t += dt;

            if (coin.t < 0) {
                continue;
            }

            const k = coin.t / coin.long;
            coin.x = coin.from[0] + coin.vx * coin.t + coin.wide * 4 * k * (1 - k);
            coin.y = coin.from[1] + coin.vy * coin.t + (GRAVITY * coin.t ** 2) / 2;
            coin.turn += coin.spin * dt;
            coin.tilt += coin.roll * dt;
            coin.width = coin.size * Math.min(1, 0.55 + 4 * coin.t) * (1 - 0.18 * k);
            coin.inside = coin.inside && coin.y >= rim - coin.width * 0.2;
        }

        const there = coins.filter((coin) => coin.t >= coin.long).length;
        coins = coins.filter((coin) => coin.t < coin.long);

        for (let i = 0; i < there; i++) {
            landed();
        }
    };

    const moveSparks = (dt: number): void => {
        for (const one of sparks) {
            one.t += dt;

            if (!one.drifts) {
                one.vy += 900 * dt;
                one.vx *= 1 - 1.6 * dt;
            }

            one.x += one.vx * dt;
            one.y += one.vy * dt;
        }

        sparks = sparks.filter(({ t, life }) => t < life);
    };

    /** Gold dust keeps drifting up from the whole mouth of an open chest. */
    const shine = (dt: number, now: number): void => {
        light += (0.85 + 0.08 * Math.sin(now / 420) - light) * Math.min(1, dt * 9);
        pile = Math.max(0, pile - dt * 1.1);
        dust += dt;

        if (dust > 0.16 && !isLeaving) {
            const [x, y] = spot(WIDE / 2 + between(-38, 38), 44);
            dust = 0;
            sparks.push({
                x,
                y,
                vx: between(-8, 8),
                vy: between(-64, -36),
                t: 0,
                life: between(1, 1.8),
                size: between(0.3, 0.7),
                spin: between(-2, 2),
                isStar: Math.random() < 0.4,
                drifts: true,
                color: DUST[Math.random() < 0.5 ? 0 : 1],
            });
        }
    };

    const turn = (next: Tier): void => {
        const look = { kind: next, ink: inksOf(next), shown: calm ? 1 : 0 };
        looks = calm ? [look] : [...looks, look];

        if (calm) {
            paint();
        }
    };

    const climb = (dt: number): void => {
        for (const look of looks) {
            if (look.shown === 1) {
                continue;
            }

            look.shown = Math.min(1, look.shown + dt / CLIMB);

            // Sparks leave both of its sides where the light is.
            for (const [x, way] of [
                [12, -1],
                [108, 1],
            ] as const) {
                const [atX, atY] = spot(x, Math.max(16, climbedTo(look.shown)));
                sparks.push({
                    x: atX,
                    y: atY - lift,
                    vx: way * between(60, 260),
                    vy: between(-260, -60),
                    t: 0,
                    life: between(0.4, 0.8),
                    size: between(0.4, 1),
                    spin: between(-5, 5),
                    isStar: Math.random() < 0.5,
                    drifts: false,
                    color: Math.random() < 0.5 ? CHEST_LIGHT[look.kind].shine : "#fff",
                });
            }

            if (look.shown === 1) {
                looks = looks.slice(looks.indexOf(look));
                flash = 0.3;
                squashing += 2.4;
            }
        }
    };

    let last = performance.now();
    const step = (now: number): void => {
        const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
        last = now;

        for (const hop of hops) {
            hop.after -= dt;
        }

        const due = hops.filter(({ after }) => after <= 0);
        hops = hops.filter(({ after }) => after > 0);

        for (const { go } of due) {
            go();
        }

        for (let i = 0; i < 6; i++) {
            move(dt / 6);
        }

        climb(dt);
        flash = Math.max(0, flash - dt / 0.3);

        if (isOpen) {
            shine(dt, now);
        }

        moveCoins(dt);
        moveSparks(dt);
        paint();
        frame = requestAnimationFrame(step);
    };

    const measure = (): void => {
        const box = prop.getBoundingClientRect();
        const around = canvas.getBoundingClientRect();
        sharp = Math.min(2, devicePixelRatio || 1);
        wide = canvas.clientWidth;
        const [w, h] = [Math.round(wide * sharp), Math.round(canvas.clientHeight * sharp)];

        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }

        scale = box.width / WIDE;
        left = box.left - around.left;
        top = box.top - around.top;

        if (calm) {
            paint();
        }
    };

    const sized = new ResizeObserver(measure);
    sized.observe(prop.parentElement ?? prop);
    sized.observe(canvas);
    measure();

    if (!calm) {
        frame = requestAnimationFrame(step);
    }

    return {
        tap(before) {
            if (calm) {
                return;
            }

            squashing -= 5.5 + 1.5 * before;
            leaning += (before % 2 === 0 ? -1 : 1) * (1.7 + 0.5 * before);
            hops.push({
                after: 0.045,
                go() {
                    lifting = 215 + 65 * before;
                    lift += 0.1;
                    lidding += 6 + 1.6 * before;
                },
            });
            spark(5 + 3 * before, spot(60, 52), 230 + 60 * before);
        },

        better(next) {
            turn(next);

            // Higher than a tap alone, so there is time to see it change.
            if (!calm) {
                hops.push({
                    after: 0.05,
                    go() {
                        lifting += 210;
                    },
                });
            }
        },

        turn,

        open(many, into, land) {
            isOpen = true;

            if (calm) {
                [lid, drop, light, pile] = [LID_OPEN, 11, 0.85, 0];
                paint();
                return Promise.resolve();
            }

            squashing += 5;
            lidding += 7;
            spark(26, spot(60, 44), 560);
            const [toX, toY] = into();

            return new Promise((resolve) => {
                let left = many;
                landed = () => {
                    land();
                    left--;

                    if (left === 0) {
                        resolve();
                    }
                };
                coins = Array.from({ length: many }, (_, i): Coin => {
                    const from = spot(60 + between(-30, 30), 54);
                    const long = between(0.88, 1.16);

                    return {
                        t: -COINS_AFTER / 1000 - (i / many) * 0.42,
                        long,
                        from,
                        x: from[0],
                        y: from[1],
                        vx: (toX - from[0]) / long,
                        vy: (toY - from[1] - (GRAVITY * long ** 2) / 2) / long,
                        // To one side and the other, never twice alike.
                        wide: (((i * 0.618) % 1) * 2 - 1) * Math.min(130, wide * 0.3),
                        inside: true,
                        size: between(30, 38),
                        width: 0,
                        turn: between(0, 6),
                        spin: between(7, 12),
                        tilt: between(-0.4, 0.4),
                        roll: between(-1, 1),
                    };
                });
            });
        },

        mouth() {
            const around = canvas.getBoundingClientRect();
            const [x, y] = spot(60, 48);

            return [x + around.left, y + around.top];
        },

        leave() {
            isLeaving = true;
            sliding = 260;

            return wait(330);
        },

        stop() {
            sized.disconnect();
            cancelAnimationFrame(frame);
        },
    };
}
