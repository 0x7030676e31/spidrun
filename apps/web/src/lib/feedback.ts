import {
    type MilestoneTier,
    type Profile,
    type RunEvent,
    type StreakTier,
    streakCrossed,
    typingStreak,
    type VibrationLevel,
} from "@spidrun/core";

import { vibrate as playVibration, scaleVibration, type VibrationPattern } from "./haptics";

export interface Feedback {
    key(correct: boolean): void;
    lifeLost(): void;
    milestone(tier: MilestoneTier): void;
    /** "best" for a new personal best or a Legendary pass. */
    runEnded(kind: "done" | "best"): void;
    streak(tier: StreakTier): void;
    /** A results tick; each step sounds a semitone higher. */
    tick(step: number): void;
    /** A target reached on the results. */
    stamp(): void;
    /** A new best on the results. */
    fanfare(): void;
    chest?(tap: number, tier: number, upgrade: boolean): void;
    /** One notch of a slider, or a choice made in a list. */
    step(): void;
    /** A section opening (rising) or closing (falling). */
    toggle(open: boolean): void;
    /** A tab change. */
    tab(): void;
}

interface Blip {
    hz: number;
    ms: number;
}

const KEY_CORRECT_VIBRATION = 8;
const KEY_WRONG_VIBRATION = 30;
const LIFE_LOST_VIBRATION = [40, 30, 40];
const MILESTONE_VIBRATION: Record<MilestoneTier, VibrationPattern> = {
    20: 15,
    100: [20, 40, 20],
    500: [30, 40, 30, 40, 60],
    1000: [40, 40, 40, 40, 120],
};

const KEY_CORRECT_BLIPS: Blip[] = [{ hz: 880, ms: 30 }];
const KEY_WRONG_BLIPS: Blip[] = [{ hz: 160, ms: 90 }];
const LIFE_LOST_BLIPS: Blip[] = [
    { hz: 220, ms: 90 },
    { hz: 150, ms: 140 },
];
const MILESTONE_BLIPS: Record<MilestoneTier, Blip[]> = {
    20: [{ hz: 660, ms: 80 }],
    100: [
        { hz: 660, ms: 80 },
        { hz: 880, ms: 110 },
    ],
    500: [
        { hz: 660, ms: 80 },
        { hz: 880, ms: 80 },
        { hz: 1100, ms: 130 },
    ],
    1000: [
        { hz: 660, ms: 80 },
        { hz: 880, ms: 80 },
        { hz: 1100, ms: 80 },
        { hz: 1320, ms: 200 },
    ],
};
const RUN_END_BLIPS: Record<"done" | "best", Blip[]> = {
    done: [
        { hz: 523, ms: 90 },
        { hz: 784, ms: 170 },
    ],
    best: [
        { hz: 659, ms: 80 },
        { hz: 880, ms: 80 },
        { hz: 1175, ms: 240 },
    ],
};
const STREAK_BLIPS: Record<StreakTier, Blip[]> = {
    25: [
        { hz: 740, ms: 45 },
        { hz: 988, ms: 70 },
    ],
    50: [
        { hz: 740, ms: 40 },
        { hz: 988, ms: 40 },
        { hz: 1319, ms: 80 },
    ],
    100: [
        { hz: 988, ms: 40 },
        { hz: 1319, ms: 40 },
        { hz: 1760, ms: 110 },
    ],
};
const TICK_BASE_HZ = 520;
const TICK_MAX_STEP = 18;
const TICK_MS = 22;
const STAMP_VIBRATION = 25;
const STEP_VIBRATION = 4;
const STEP_BLIPS: Blip[] = [{ hz: 1200, ms: 10 }];
const TOGGLE_BLIPS: Record<"open" | "close", Blip[]> = {
    open: [
        { hz: 660, ms: 18 },
        { hz: 880, ms: 22 },
    ],
    close: [
        { hz: 880, ms: 18 },
        { hz: 660, ms: 22 },
    ],
};
const TAB_BLIPS: Blip[] = [{ hz: 740, ms: 16 }];
const STAMP_BLIPS: Blip[] = [
    { hz: 196, ms: 60 },
    { hz: 392, ms: 130 },
];
const FANFARE_VIBRATION = [30, 40, 30, 40, 80];
const FANFARE_BLIPS: Blip[] = [
    { hz: 523, ms: 90 },
    { hz: 659, ms: 90 },
    { hz: 784, ms: 90 },
    { hz: 1047, ms: 120 },
    { hz: 1319, ms: 280 },
];
/** Gain at volume 50, the default; volume 100 doubles it. */
const BLIP_GAIN_AT_HALF = 0.08;

// Shared by every feedback instance: browsers cap live AudioContexts, and each screen makes its own instance.
let audio: AudioContext | null = null;
let audioFailed = false;

interface FeedbackLevels {
    /** 0 to 100. */
    volume(): number;
    vibration(): VibrationLevel;
}

/** Sounds and vibration at the levels the player set. */
export function createProfileFeedback(profile: () => Profile): Feedback {
    return createWebFeedback({ volume: () => profile().volume, vibration: () => profile().vibration });
}

export function createWebFeedback(o: FeedbackLevels): Feedback {
    function vibrate(pattern: VibrationPattern): void {
        const level = o.vibration();

        if (level > 0) {
            playVibration(scaleVibration(pattern, level));
        }
    }

    /** Created on first use, which is a key press, so autoplay rules allow it. */
    function audioContext(): AudioContext | null {
        if (audio === null && !audioFailed && typeof AudioContext !== "undefined") {
            try {
                audio = new AudioContext();
            } catch (error) {
                audioFailed = true;
                console.warn("sound is off: could not create an AudioContext", error);
            }
        }

        return audio;
    }

    function play(blips: Blip[]): void {
        const volume = o.volume();

        if (volume <= 0) {
            return;
        }

        const ctx = audioContext();

        if (ctx === null) {
            return;
        }

        if (ctx.state === "suspended") {
            ctx.resume().catch(() => {});
        }

        let start = ctx.currentTime;

        for (const blip of blips) {
            const end = start + blip.ms / 1000;
            const oscillator = ctx.createOscillator();
            const gain = ctx.createGain();

            oscillator.frequency.value = blip.hz;
            gain.gain.setValueAtTime((BLIP_GAIN_AT_HALF * volume) / 50, start);
            gain.gain.exponentialRampToValueAtTime(0.0001, end);
            oscillator.connect(gain).connect(ctx.destination);
            oscillator.start(start);
            oscillator.stop(end);

            start = end;
        }
    }

    return {
        key(correct) {
            vibrate(correct ? KEY_CORRECT_VIBRATION : KEY_WRONG_VIBRATION);
            play(correct ? KEY_CORRECT_BLIPS : KEY_WRONG_BLIPS);
        },

        lifeLost() {
            vibrate(LIFE_LOST_VIBRATION);
            play(LIFE_LOST_BLIPS);
        },

        milestone(tier) {
            vibrate(MILESTONE_VIBRATION[tier]);
            play(MILESTONE_BLIPS[tier]);
        },

        runEnded(kind) {
            play(RUN_END_BLIPS[kind]);
        },

        streak(tier) {
            play(STREAK_BLIPS[tier]);
        },

        tick(step) {
            play([{ hz: TICK_BASE_HZ * 2 ** (Math.min(step, TICK_MAX_STEP) / 12), ms: TICK_MS }]);
        },

        stamp() {
            vibrate(STAMP_VIBRATION);
            play(STAMP_BLIPS);
        },

        chest(tap, tier, upgrade) {
            const pitch = 2 ** (tier / 12);
            vibrate(tap === 3 ? [25, 35, 55] : tap === 2 ? [12, 24, 12] : 18);
            const notes = tap === 3 ? [330, 660, 880, 1100, 1320] : tap === 2 ? [155, 230] : [130];
            if (upgrade && tap < 3) notes.push(520, 780);
            play(
                notes.map((hz, i) => ({
                    hz: hz * pitch,
                    ms: i === notes.length - 1 ? (tap === 3 ? 180 : 80) : 55,
                })),
            );
        },
        fanfare() {
            vibrate(FANFARE_VIBRATION);
            play(FANFARE_BLIPS);
        },

        step() {
            vibrate(STEP_VIBRATION);
            play(STEP_BLIPS);
        },

        toggle(open) {
            play(TOGGLE_BLIPS[open ? "open" : "close"]);
        },

        tab() {
            play(TAB_BLIPS);
        },
    };
}

/**
 * Call with the run's events after each batch; sounds a streak tier the moment it's reached,
 * unless a milestone sounds on the same digit.
 */
export function streakSounder(feedback: Feedback): (events: readonly RunEvent[]) => void {
    let before = 0;
    let seen = 0;

    return (events) => {
        const after = typingStreak(events);
        const tier = streakCrossed(before, after);
        const milestone = events.slice(seen).some((event) => event.type === "milestone");

        before = after;
        seen = events.length;

        if (tier !== null && !milestone) {
            feedback.streak(tier);
        }
    };
}
