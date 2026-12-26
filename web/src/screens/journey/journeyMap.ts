import { isCalm } from "../../lib/motion";
import { between } from "../../lib/random";
import { settle } from "../../lib/timeline";
import {
    clamp,
    type Dressed,
    drawRho,
    hump,
    mix,
    oval,
    type Pose,
    pawOf,
    STANDING,
    soft,
    UNDRESSED,
} from "../../ui/rhoRig";
import { drawAir, drawFlag, drawLand, drawStops, type FlagPose, GRIP, stripe } from "./drawRoad";
import { artOf } from "./landArt";
import type { Trip } from "./lands";
import { frameOn, Way } from "./way";

/** How wide the box of Rho's drawing is at a scale of 1, and how far next to the flag he stands. In px. */
const [RHO, BESIDE] = [58, 27];
/** How many ms a px of the road takes him, and what the longest way does. */
const [PACE, LONGEST] = [10.5, 3400];
/** How much faster it all goes once the player doesn't want to wait. */
const HURRY = 4;
const STARS = ["#ffc21a", "#ffffff", "#8fe04a"];
const DARK = "#11171b";

const PLANTED: FlagPose = { tilt: 0, wave: 0, wild: 0, x: 0, y: 0 };

/** What the map shows. */
export interface Seen {
    trip: Trip;
    digits: number;
}

/** Something else was started, or the page is gone. */
class Stopped extends Error {}

interface Star {
    x: number;
    y: number;
    angle: number;
    far: number;
    size: number;
    color: string;
    from: number;
}

interface Puff {
    x: number;
    y: number;
    to: number;
    from: number;
}

/** The road to a goal on a canvas, with Rho on it. */
export class JourneyMap {
    /** Every time he is at another digit, or on another road. */
    onSeen: (seen: Seen) => void = () => {};

    readonly #canvas: HTMLCanvasElement;
    readonly #pen: CanvasRenderingContext2D;
    #trip: Trip;
    #way!: Way;
    #art: HTMLImageElement | null = null;
    #width = 1;
    #height = 1;

    /** In ms, and runs faster while in a hurry. */
    #now = 0;
    #speed = 1;
    #last = 0;
    #frame = 0;
    /** Goes up when something else starts, which ends what was going on. */
    #turn = 0;
    #waits = new Set<() => void>();

    #digits: number;
    #pose: Pose = { ...STANDING };
    #dressed: Dressed = UNDRESSED;
    #look = 0;
    #pace = 1;
    #isWalking = false;
    /** How far he stands from the end of the road. */
    #aside = 0;
    #blink = 2000;
    #flag: FlagPose = { ...PLANTED };
    /** How much Rho has the flag in his paw, from 0 to 1. */
    #held = 0;
    #passed = new Map<number, number>();
    #light: number | null = null;
    #stars: Star[] = [];
    #puffs: Puff[] = [];
    #hole: { x: number; y: number; radius: number } | null = null;

    constructor(canvas: HTMLCanvasElement, trip: Trip, digits: number) {
        this.#canvas = canvas;
        this.#pen = canvas.getContext("2d") as CanvasRenderingContext2D;
        this.#trip = trip;
        this.#digits = digits;
        this.#stand();
        void this.#load(trip);
    }

    dress(dressed: Dressed): void {
        this.#dressed = dressed;
        this.#paint();
    }

    resize(width: number, height: number): void {
        const sharp = clamp(devicePixelRatio, 1, 3);
        this.#width = width;
        this.#height = height;
        this.#canvas.width = Math.round(width * sharp);
        this.#canvas.height = Math.round(height * sharp);
        this.#pen.setTransform(sharp, 0, 0, sharp, 0, 0);
        this.#lay();
        this.#paint();
    }

    start(): void {
        if (!isCalm()) {
            this.#frame = requestAnimationFrame(this.#tick);
        }
    }

    stop(): void {
        cancelAnimationFrame(this.#frame);
        this.#turn++;
        this.#waits.clear();
    }

    hurry(): void {
        this.#speed = HURRY;
    }

    /** He walks on to so many digits, and celebrates if that is the goal. Resolves to whether he got there. */
    walk(to: number): Promise<boolean> {
        return this.#run(async () => {
            await this.#walkTo(Math.min(to, this.#trip.goal));

            if (to >= this.#trip.goal) {
                await this.#celebrate();
            } else {
                await this.#hop();
            }
        });
    }

    /** A circle closes on him and opens again at the start of another road. */
    goTo(trip: Trip, digits: number): Promise<boolean> {
        return this.#run(async () => {
            const art = this.#load(trip, false);

            if (!isCalm()) {
                const from = this.#eye();
                await this.#during(380, (k) => {
                    this.#hole = { ...from, radius: from.radius * (1 - soft(k)) };
                });
            }

            await art;
            this.#trip = trip;
            this.#art = await art;
            this.#digits = digits;
            this.#passed.clear();
            this.#stand();
            this.#lay();
            this.#tell();

            if (!isCalm()) {
                this.#hole = { ...this.#eye(), radius: 0 };
                await this.#during(50);
                // The stage can have another size by now.
                const to = this.#eye();
                await this.#during(480, (k) => {
                    this.#hole = { ...to, radius: to.radius * soft(k) };
                });
            }

            this.#hole = null;
        });
    }

    async #load(trip: Trip, isNow = true): Promise<HTMLImageElement | null> {
        try {
            const art = await artOf(trip);

            if (isNow && this.#trip === trip) {
                this.#art = art;
                this.#paint();
            }

            return art;
        } catch {
            // Without its picture the road is still there.
            return null;
        }
    }

    #lay(): void {
        this.#way = new Way(this.#trip, frameOn(this.#trip, this.#width, this.#height), this.#height);
    }

    /** At rest, wherever he is. */
    #stand(): void {
        this.#pose = { ...STANDING };
        this.#look = 0;
        this.#isWalking = false;
        this.#aside = this.#digits >= this.#trip.goal ? -BESIDE : 0;
        this.#flag = { ...PLANTED, wave: this.#flag.wave };
        this.#held = 0;
        this.#light = null;
        this.#hole = null;
    }

    async #run(what: () => Promise<void>): Promise<boolean> {
        this.#turn++;
        this.#waits.clear();
        this.#speed = 1;
        this.#stand();

        try {
            await what();
            this.#paint();

            return true;
        } catch (error) {
            if (error instanceof Stopped) {
                return false;
            }

            throw error;
        } finally {
            this.#speed = 1;
        }
    }

    /** Calls `draw` with 0 to 1 for so long. */
    #during(ms: number, draw: (k: number) => void = () => {}): Promise<void> {
        if (isCalm()) {
            draw(1);

            return Promise.resolve();
        }

        const [from, turn] = [this.#now, this.#turn];

        return new Promise((resolve, reject) => {
            const go = (): void => {
                if (turn !== this.#turn) {
                    this.#waits.delete(go);
                    reject(new Stopped());

                    return;
                }

                const k = clamp((this.#now - from) / ms);
                draw(k);

                if (k === 1) {
                    this.#waits.delete(go);
                    resolve();
                }
            };

            this.#waits.add(go);
        });
    }

    /** He looks along the road. */
    #face(): void {
        const far = this.#way.farOf(this.#digits);
        const [here, ahead] = [this.#way.along(far), this.#way.along(far + 0.012)];
        const length = Math.hypot(ahead.x - here.x, ahead.y - here.y) || 1;
        this.#look = clamp(((ahead.x - here.x) / length) * 1.25, -1, 1);
    }

    async #walkTo(to: number): Promise<void> {
        const from = this.#digits;
        const px = this.#way.between(from, to);
        const ms = clamp(Math.min(px * PACE, 1500 + px * 1.75), 650, LONGEST);
        const soften = Math.min(0.24, 260 / ms);
        const top = 1 / (1 - soften);
        /** Sets off and slows down softly, and is as fast all the way in between. */
        const pace = (k: number): number =>
            k < soften
                ? (top * k * k) / (2 * soften)
                : k > 1 - soften
                  ? 1 - (top * (1 - k) ** 2) / (2 * soften)
                  : top * (k - soften / 2);

        this.#pace = clamp(px / ms / 0.105, 0.9, 1.9);
        this.#face();
        await this.#during(180);
        this.#isWalking = true;

        await this.#during(ms, (k) => {
            this.#digits = mix(from, to, clamp(pace(k)));

            if (k < 0.97) {
                this.#face();
            }

            this.#pass(from);
            this.#tell();
        });

        this.#digits = to;
        this.#tell();
    }

    #tell(): void {
        this.onSeen({ trip: this.#trip, digits: Math.floor(this.#digits) });
    }

    /** The stops he has left behind come up again. */
    #pass(from: number): void {
        const here = this.#way.spotOf(this.#digits);

        for (const stop of this.#trip.stops) {
            const { x, y, scale } = this.#way.spotOf(stop);

            if (
                stop > from &&
                stop < this.#digits &&
                !this.#passed.has(stop) &&
                Math.hypot(x - here.x, y - here.y) > 24 * scale
            ) {
                this.#passed.set(stop, this.#now);
            }
        }
    }

    async #hop(): Promise<void> {
        this.#isWalking = false;
        this.#look = 0;
        await this.#during(240);
        await this.#during(110, (k) => {
            this.#pose.squash = 0.1 * settle(k);
        });
        this.#pose.joy = 1;
        await this.#during(420, (k) => {
            this.#pose.lift = 9 * hump(k);
            this.#pose.squash = mix(0.1, -0.05, soft(k * 5)) * (k < 0.2 ? 1 : 1 - k);
        });
        await this.#during(190, (k) => {
            this.#pose.squash = 0.09 * hump(k);
        });
        this.#pose.lift = 0;
    }

    /** He steps next to the flag, lifts it, waves it once and plants it. Then a light runs up the whole road. */
    async #celebrate(): Promise<void> {
        const pose = this.#pose;
        this.#look = -1;
        await this.#during(360, (k) => {
            this.#aside = -BESIDE * k;
        });
        this.#isWalking = false;
        this.#look = 0;
        await this.#during(140);
        await this.#during(180, (k) => {
            pose.right = soft(k);
            pose.squash = 0.08 * soft(k);
        });

        pose.joy = 1;
        let isLit = false;
        await this.#during(420, (k) => {
            this.#held = soft(k * 3);
            this.#flag.wild = settle(k);
            pose.lift = 11 * hump(k);
            pose.squash = 0.08 * (1 - settle(k)) - 0.04 * hump(k);

            if (k > 0.4 && !isLit) {
                isLit = true;
                this.#burst();
            }
        });
        await this.#during(1500, (k) => {
            const swing = Math.sin(k * Math.PI * 2) * hump(0.12 + 0.76 * k);
            this.#flag.tilt = 0.11 * swing;
            pose.lean = 0.05 * swing;
            pose.left = 0.95 * soft(k * 5) * (1 - soft(k * 5 - 4));
        });

        const { tilt } = this.#flag;
        await this.#during(240, (k) => {
            this.#held = 1 - k * k;
            this.#flag.tilt = tilt * (1 - k);
        });
        this.#dust();
        await this.#during(900, (k) => {
            const down = clamp(k * 4.5);
            pose.squash = 0.08 * hump(down);
            pose.right = 1 - soft(down);
            this.#flag.wild = 1 - down;
            this.#light = k < 1 ? soft(k) * 1.12 : null;
        });
    }

    #burst(): void {
        if (isCalm()) {
            return;
        }

        const { x, y } = this.#way.end;

        for (let i = 0; i < 14; i++) {
            this.#stars.push({
                x: x + 8,
                y: y - 62,
                angle: ((i + between(0, 0.5)) / 14) * 2 * Math.PI,
                far: between(46, 80),
                size: between(5, 9),
                color: STARS[i % STARS.length] as string,
                from: this.#now,
            });
        }
    }

    #dust(): void {
        const { x, y } = this.#way.end;

        for (const side of [-1, 1]) {
            this.#puffs.push({ x: x + 5 * side, y, to: 12 * side, from: this.#now });
        }
    }

    /** Where a circle closes on him, and how large it is to show the whole stage. */
    #eye(): { x: number; y: number; radius: number } {
        const { x: road, y: foot, scale } = this.#way.spotOf(this.#digits);
        const [x, y] = [road + this.#aside * scale, foot - 24 * scale];

        return {
            x,
            y,
            radius: Math.hypot(Math.max(x, this.#width - x), Math.max(y, this.#height - y)) + 4,
        };
    }

    #tick = (at: number): void => {
        const seconds = clamp((at - this.#last) / 1000, 0, 0.034) * this.#speed;
        this.#last = at;
        this.#now += seconds * 1000;
        this.#move(seconds);

        for (const go of [...this.#waits]) {
            go();
        }

        this.#paint();
        this.#frame = requestAnimationFrame(this.#tick);
    };

    /** What goes on by itself. */
    #move(seconds: number): void {
        const pose = this.#pose;
        const steps = Math.floor(pose.step / Math.PI);
        pose.yaw += (this.#look - pose.yaw) * (1 - Math.exp(-seconds * 13));
        pose.go = clamp(pose.go + (this.#isWalking ? 7 : -7) * seconds);
        pose.step = pose.go > 0 ? pose.step + seconds * Math.PI * 5 * this.#pace : 0;
        pose.shut = hump((this.#now - this.#blink) / 150);
        this.#flag.wave += seconds * (2.6 + 2 * this.#flag.wild);

        if (this.#now > this.#blink + 150) {
            this.#blink = this.#now + between(3000, 6500);
        }

        // Only a fast walk raises dust.
        if (this.#pace > 1.25 && pose.go > 0.8 && Math.floor(pose.step / Math.PI) !== steps) {
            const { x, y, scale } = this.#way.spotOf(this.#digits);
            this.#puffs.push({
                x: x + this.#aside * scale - 10 * pose.yaw,
                y: y + 3,
                to: -9 * pose.yaw,
                from: this.#now,
            });
        }

        this.#puffs = this.#puffs.filter(({ from }) => this.#now - from < 380);
        this.#stars = this.#stars.filter(({ from }) => this.#now - from < 760);
    }

    #paint(): void {
        if (!this.#way) {
            return;
        }

        const c = this.#pen;
        const [way, width, height] = [this.#way, this.#width, this.#height];
        c.fillStyle = this.#trip.land.sky;
        c.fillRect(0, 0, width, height);
        drawLand(c, way, this.#art, this.#digits > this.#trip.start ? way.farOf(this.#digits) : 0);

        // The title is written over it.
        const shade = c.createLinearGradient(0, 0, 0, 78);
        shade.addColorStop(0, "rgb(10 16 24 / .66)");
        shade.addColorStop(1, "rgb(10 16 24 / 0)");
        c.fillStyle = shade;
        c.fillRect(0, 0, width, 78);

        if (this.#light !== null) {
            c.globalAlpha = 0.9;
            stripe(c, way, clamp(this.#light - 0.09), clamp(this.#light), "#d9ffb0");
            c.globalAlpha = 1;
        }

        drawStops(c, way, {
            digits: this.#digits,
            popped: (stop) => {
                const at = this.#passed.get(stop);

                return at === undefined ? 1 : clamp((this.#now - at) / 380);
            },
            light: this.#light,
        });
        this.#paintRho();
        drawAir(c, this.#trip.land, width, height, isCalm() ? 0 : this.#now / 1000);
        this.#paintStars();

        if (this.#hole) {
            const { x, y, radius } = this.#hole;
            c.fillStyle = DARK;
            c.beginPath();
            c.rect(0, 0, width, height);
            c.arc(x, y, Math.max(0, radius), 0, 7);
            c.fill("evenodd");
        }
    }

    #paintRho(): void {
        const c = this.#pen;
        const { end } = this.#way;
        const { x: road, y, scale } = this.#way.spotOf(this.#digits);
        const [x, size, foot] = [road + this.#aside * scale, RHO * scale, y + 4 * scale];
        const breath = isCalm() ? 0 : 0.009 * Math.sin(this.#now / 620);
        const pose = { ...this.#pose, squash: this.#pose.squash + breath, lift: this.#pose.lift * scale };
        const paw = pawOf(size, pose);
        const flagScale = (1.08 * this.#way.frame.size) / 360;

        drawFlag(
            c,
            end.x,
            end.y + 1,
            flagScale,
            {
                ...this.#flag,
                x: this.#held * (x + paw.x - end.x),
                y: this.#held * (foot + paw.y - end.y - 1 + (GRIP - 5) * flagScale),
            },
            this.#trip.goal,
        );

        for (const puff of this.#puffs) {
            const k = settle(clamp((this.#now - puff.from) / 380));
            c.globalAlpha = 0.55 * (1 - k);
            oval(c, puff.x + puff.to * k, puff.y - 4 * k, 2 + 3 * k, 1.6 + 2.4 * k, "#fff3df");
        }

        c.globalAlpha = 1;
        drawRho(c, x, foot, size, pose, this.#dressed);
    }

    #paintStars(): void {
        const c = this.#pen;

        for (const { x, y, angle, far, size, color, from } of this.#stars) {
            const k = clamp((this.#now - from) / 760);
            const away = far * settle(clamp(k * 1.1));
            const radius = size * (k < 0.25 ? k * 4 : 1 - (k - 0.25) / 0.75);
            c.save();
            c.translate(x + away * Math.cos(angle), y + away * Math.sin(angle) + 26 * k * k);
            c.rotate(angle + k);
            c.fillStyle = color;
            c.beginPath();

            for (let i = 0; i < 8; i++) {
                const out = i % 2 ? radius * 0.42 : radius;
                c.lineTo(out * Math.cos((i * Math.PI) / 4), out * Math.sin((i * Math.PI) / 4));
            }

            c.fill();
            c.restore();
        }
    }
}
