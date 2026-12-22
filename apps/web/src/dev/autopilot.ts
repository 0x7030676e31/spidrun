import type { PiDigits } from "@spidrun/core";

import type { Account } from "../account/account";

export interface Typing {
    /** Right digits to type, or "end" for as long as the session goes on. */
    to: number | "end";
    /** Wrong digits after those. */
    slips?: number;
}

/** Between two keys, in ms. */
const PACE = 22;
/** Longer than keys are ignored after a slip or a new stage. */
const AFTER_SLIP = 1000;

let turn = 0;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Presses keys the way a keyboard does, so the screens can't tell the difference. */
function press(digit: number): void {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: String(digit), cancelable: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: String(digit) }));
}

export function stopTyping(): void {
    turn++;
}

/** Types into the open session until it is done, over, or something else is asked for. */
export async function typeAlong(account: Account, pi: PiDigits, { to, slips = 0 }: Typing): Promise<void> {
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
            press((pi.at(now.reached + 1) + 4) % 10);
            slipped += account.session()?.slips.length === before.length ? 0 : 1;
            await pause(AFTER_SLIP);
        }

        await pause(PACE);
    }
}
