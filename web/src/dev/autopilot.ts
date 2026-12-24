import type { PiDigits } from "@spidrun/core";
import { batch } from "solid-js";

import type { Account } from "../account/account";

export interface Typing {
    /** Right digits to type, or "end" for as long as the session goes on. */
    to: number | "end";
    /** Wrong digits after those. */
    slips?: number;
    /** In Runway, digits typed after all that and left unchecked. */
    ahead?: number;
}

/** Between two keys, in ms. */
const PACE = 22;
/** Longer than keys are ignored after a slip or a new stage. */
const AFTER_SLIP = 1000;

let turn = 0;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Presses keys the way a keyboard does, so the screens can't tell the difference. */
function press(digit: number, more: readonly number[] = []): void {
    for (const key of [digit, ...more]) {
        tap(String(key));
    }

    tap("Enter");
}

/** Enter does nothing in Classic. */
function tap(key: string): void {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key }));
}

export function stopTyping(): void {
    turn++;
}

/** So many at a time that the screen only shows every few hundredth of them. */
const AT_ONCE = 500;

/** A free practice of this many digits from the first one on, typed as fast as the device can, for the XP. */
export async function typeALot(account: Account, pi: PiDigits, many: number): Promise<void> {
    const mine = ++turn;
    account.begin({ mode: "free", after: 0, aim: null });

    for (let typed = 0; typed < many && mine === turn; typed += AT_ONCE) {
        batch(() => {
            for (let i = typed + 1; i <= Math.min(many, typed + AT_ONCE); i++) {
                account.type(pi.at(i));
            }
        });
        await pause(0);
    }

    if (mine === turn) {
        await account.end();
    }
}

/** Types into the open session until it is done, over, or something else is asked for. */
export async function typeAlong(
    account: Account,
    pi: PiDigits,
    { to, slips = 0, ahead = 0 }: Typing,
): Promise<void> {
    const mine = ++turn;
    const id = account.session()?.id;
    let typed = 0;
    let slipped = 0;

    const session = () => {
        const now = account.session();

        return mine === turn && now?.id === id && now?.endedAt === null ? now : null;
    };

    for (let now = session(); now !== null; now = session()) {
        if (to !== "end" && typed >= to && slipped >= slips) {
            for (let i = 0; i < ahead && !now.flagged; i++) {
                tap(String(pi.at(now.reached + 1 + i)));
            }

            return;
        }

        if (now.paused) {
            account.carryOn();
        } else if (to === "end" || typed < to) {
            const { lastKeyAt } = now;
            press(pi.at(now.reached + 1));
            typed += account.session()?.lastKeyAt === lastKeyAt ? 0 : 1;
        } else {
            const { slips: before } = now;
            const more = Array.from({ length: now.input === "runway" ? ahead : 0 }, (_, i) =>
                pi.at(now.reached + 2 + i),
            );
            press((pi.at(now.reached + 1) + 4) % 10, more);
            slipped += account.session()?.slips.length === before.length ? 0 : 1;
            await pause(AFTER_SLIP);
        }

        await pause(PACE);
    }
}
