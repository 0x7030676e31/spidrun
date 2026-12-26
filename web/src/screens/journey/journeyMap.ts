import { feedback } from "../../lib/feedback";
import { count } from "../../lib/format";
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
import {
    drawAir,
    drawFlag,
    drawLand,
    drawNote,
    drawRing,
    drawStops,
    type FlagPose,
    GRIP,
    SINK,
    stripe,
} from "./drawRoad";
import { artOf } from "./landArt";
import type { Trip } from "./lands";
import { frameOn, Way } from "./way";

/** How wide the box of Rho's drawing is at a scale of 1, and how far next to the flag he stands. In px. */
const [RHO, BESIDE] = [58, 27];
/** How many ms a px of the road takes him, and what the longest way does. */
const [PACE, LONGEST] = [10.5, 3400];
/** How much faster it all goes once the player doesn't want to wait. */
const HURRY = 4;
/** How far before a stop he jumps, and how far behind it he lands again. In px at a scale of 1. */
const [LEAP, DOWN] = [44, 34];
/** How much of a run that fell short he runs again at most. In px. */
const AGAIN = 400;
/** How long a ring on the ground and a number over him last, in ms. */
const [RING, NOTE] = [520, 900];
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

interface Ring {
    x: number;
    y: number;
    scale: number;
    from: number;
}

/** A number over where he is, or over where he was. */
interface Note {
    text: string;
    digits: number | null;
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
    /** How far the player has got while he runs a shorter run again. */
    #best = 0;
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
    #rings: Ring[] = [];
    #notes: Note[] = [];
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

    /** He runs the end of a run again that fell short, and goes back to where the best one got. */
    again(run: number): Promise<boolean> {
        return this.#run(async () => {
            const best = this.#digits;
            const { start } = this.#trip;
            const from = Math.max(start, run - AGAIN * this.#perPx());
            this.#best = best;
            this.#digits = from;
            await this.#during(260);
            await this.#stride(from, run, 0.2, true, true);
            this.#isWalking = false;
            this.#look = 0;
            this.#say(run, run);
            await this.#during(170, (k) => {
                this.#pose.squash = 0.1 * hump(k);
            });

            if (run < best) {
                await this.#during(360);
                await this.#stride(run, best, 0.16, true, true);
                this.#isWalking = false;
                this.#look = 0;
            }

            await this.#during(200, (k) => {
                this.#pose.squash = 0.08 * hump(k);
            });
            this.#best = 0;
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
        this.#best = 0;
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

    /** How many digits a px of the road is. */
    #perPx(): number {
        const { start, goal } = this.#trip;

        return (goal - start) / Math.max(1, this.#way.between(start, goal));
    }

    async #walkTo(to: number): Promise<void> {
        const from = this.#digits;
        const px = this.#way.between(from, to);
        const speed = px / clamp(Math.min(px * PACE, 1500 + px * 1.75), 650, LONGEST);
        const perPx = this.#perPx();
        let here = from;

        this.#face();
        await this.#during(180);

        for (const stop of this.#trip.stops.filter((at) => at > from && at <= to)) {
            const { scale } = this.#way.spotOf(stop);
            const near = Math.max(here, stop - LEAP * scale * perPx);
            await this.#stride(here, near, speed, here === from, false);
            await this.#land(near, stop);
            here = Math.min(to, stop + DOWN * scale * perPx);
            await this.#leave(stop, here);
        }

        await this.#stride(here, to, speed, here === from, true);
        this.#digits = to;
        this.#tell();
    }

    /** Walks so many px in a ms, and sets off or stops softly. */
    async #stride(from: number, to: number, speed: number, isFirst: boolean, isLast: boolean): Promise<void> {
        const px = this.#way.between(from, to);

        if (px < 1) {
            return;
        }

        const share = Math.min(0.45, (260 * speed) / px);
        const [rise, fall] = [isFirst ? share : 0, isLast ? share : 0];
        const top = 1 / (1 - (rise + fall) / 2);
        const pace = (k: number): number =>
            k < rise
                ? (top * k * k) / (2 * rise)
                : k > 1 - fall
                  ? 1 - (top * (1 - k) ** 2) / (2 * fall)
                  : top * (k - rise / 2);

        this.#pace = clamp(speed / 0.105, 0.9, 1.9);
        this.#isWalking = true;
        await this.#during((px / speed) * top, (k) => {
            this.#go(mix(from, to, clamp(pace(k))), k < 0.97);
        });
    }

    #go(digits: number, looks = true): void {
        this.#digits = digits;
        this.#tell();

        if (looks) {
            this.#face();
        }
    }

    /** Onto a stop, which gives way and turns green under him. */
    async #land(from: number, stop: number): Promise<void> {
        const pose = this.#pose;
        this.#isWalking = false;
        // Still white until it is all the way down.
        this.#passed.set(stop, Number.POSITIVE_INFINITY);
        await this.#during(360, (k) => {
            const up = clamp((k - 0.16) / 0.84);
            this.#go(mix(from, stop, up), k < 0.9);
            pose.lift = 30 * hump(up);
            pose.squash = up === 0 ? 0.12 * hump(k / 0.32) : -0.07 * hump(up);
        });
        this.#digits = stop;
        this.#tell();
        pose.lift = 0;
        feedback("knock");
        await this.#during(130, (k) => {
            pose.squash = 0.18 * settle(k);
        });

        const { x, y, scale } = this.#way.spotOf(stop);
        this.#passed.set(stop, this.#now);
        this.#say(stop);
        this.#burst(x, y - 14 * scale, 7, 0.8);

        if (!isCalm()) {
            this.#rings.push({ x, y, scale, from: this.#now });
        }

        await this.#during(210, (k) => {
            pose.squash = mix(0.18, 0, settle(k)) - 0.05 * hump(k);
        });
    }

    /** Off it again. Without room to go on he stays. */
    async #leave(stop: number, to: number): Promise<void> {
        if (to > stop) {
            await this.#during(250, (k) => {
                this.#go(mix(stop, to, k));
                this.#pose.lift = 15 * hump(k);
            });
        }

        this.#pose.lift = 0;
        this.#pose.squash = 0;
    }

    /** A number rises over him. It goes with him, or stays at `digits`. */
    #say(number: number, digits: number | null = null): void {
        if (!isCalm()) {
            this.#notes.push({ text: count(number), digits, from: this.#now });
        }
    }

    #tell(): void {
        this.onSeen({ trip: this.#trip, digits: Math.floor(Math.max(this.#digits, this.#best)) });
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
                const { x, y } = this.#way.end;
                this.#burst(x + 8, y - 62, 14);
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

    #burst(x: number, y: number, many: number, wide = 1): void {
        if (isCalm()) {
            return;
        }

        for (let i = 0; i < many; i++) {
            this.#stars.push({
                x,
                y,
                angle: ((i + between(0, 0.5)) / many) * 2 * Math.PI,
                far: between(46, 80) * wide,
                size: between(5, 9) * wide,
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
        this.#rings = this.#rings.filter(({ from }) => this.#now - from < RING);
        this.#notes = this.#notes.filter(({ from }) => this.#now - from < NOTE);
    }

    #paint(): void {
        if (!this.#way) {
            return;
        }

        const c = this.#pen;
        const [way, width, height] = [this.#way, this.#width, this.#height];
        c.fillStyle = this.#trip.land.sky;
        c.fillRect(0, 0, width, height);
        const best = Math.max(this.#digits, this.#best);
        const farOf = (digits: number): number => (digits > this.#trip.start ? way.farOf(digits) : 0);
        drawLand(c, way, this.#art, farOf(best), farOf(this.#digits));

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
            lift: this.#pose.lift,
            go: this.#pose.go,
            best,
            popped: (stop) => {
                const at = this.#passed.get(stop);

                return at === undefined ? 1 : clamp((this.#now - at) / 420);
            },
            light: this.#light,
        });

        for (const { x, y, scale, from } of this.#rings) {
            drawRing(c, x, y, scale, clamp((this.#now - from) / RING));
        }

        this.#paintRho();
        drawAir(c, this.#trip.land, width, height, isCalm() ? 0 : this.#now / 1000);
        this.#paintStars();

        for (const { text, digits, from } of this.#notes) {
            const { x, y, scale } = way.spotOf(digits ?? this.#digits);
            const up = 42 + (digits === null ? this.#pose.lift : 0);
            drawNote(c, text, x, y - up * scale, scale, clamp((this.#now - from) / NOTE));
        }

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
        /** The stop he is on takes him down with it. */
        const low = this.#passed.has(this.#digits) ? SINK * scale * clamp(this.#pose.squash / 0.18) : 0;
        const [x, size, foot] = [road + this.#aside * scale, RHO * scale, y + 4 * scale + low];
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
