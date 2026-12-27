import {
    addDays,
    checkpointChest,
    chestsFrom,
    levelAt,
    levelPay,
    type Overview,
    type PiDigits,
    type Run,
    startSession,
} from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import type { Account } from "../account/account";
import { digitsOf } from "../lib/words";
import { NEXT, type ResultPage } from "../screens/result/endings";
import { Result } from "../screens/result/Result";
import { Sharing } from "../screens/share/ShareSheet";
import { Wearing } from "../ui/Rho";
import type { Scene } from "./scenes";

const nothing = (): void => {};

function pageOf(page: NonNullable<Scene["page"]>): ResultPage {
    switch (page.kind) {
        case "goal":
        case "earned":
            return page;
        case "checkpoint":
            return {
                ...page,
                title: "Checkpoint passed!",
                text:
                    page.index === 99
                        ? "That's every digit there is here."
                        : `${digitsOf([page.index * 1000 + 1001, page.index * 1000 + 2000])} are open.`,
                actions: NEXT,
            };
        default:
            return { kind: page.kind };
    }
}

/** A checkpoint that was just passed. */
const passedRun = (index: number, day: string): Run => ({
    id: "dev",
    mode: "checkpoint",
    day,
    at: 0,
    from: index * 1000 + 1,
    to: (index + 1) * 1000,
    ms: 118_000,
    slips: [],
    splits: [],
    goal: null,
    earned: [[index * 1000 + 1, index * 1000 + 250]],
    clean: [],
    aided: [],
    bonus: [],
    learned: [],
    checkpoints: [index],
    xp: 50_000,
    coins: 1250,
});

/** One page of a result over the app, from numbers that were never earned. */
export function PageScene(props: { page: NonNullable<Scene["page"]>; account: Account; pi: PiDigits }) {
    const { page, account } = props;
    const me = account.overview();
    const [open, setOpen] = createSignal(true);
    const session = startSession({
        id: "dev",
        mode: "ranked",
        lives: 3,
        steps: [{ kind: "type", from: 1, to: null }],
    });

    /** This player with so much XP, and the chests of the levels they skipped to. */
    const withXp = (xp: number): Overview => {
        const level = levelAt(xp);
        const given = Array.from({ length: level.level }, (_, i) =>
            chestsFrom(`dev:${i + 1}`, levelPay(i + 1).chests),
        );

        return { ...me, level, chests: [...me.chests, ...given.flat()] };
    };

    const at = (isAfter: boolean): Overview =>
        page.kind === "level"
            ? withXp(page.xp[isAfter ? 1 : 0])
            : page.kind !== "streak"
              ? me
              : {
                    ...me,
                    streak: isAfter ? page.days : page.days - 1,
                    longest: isAfter ? page.days : page.days - 1,
                    forgiven: new Set(page.frozen?.map((back) => addDays(me.today.day, -back))),
                    today: { ...me.today, done: isAfter },
                };

    return (
        <Wearing.Provider value={account.worn}>
            <Sharing.Provider value={{ pi: props.pi, today: () => me.today.day, owned: () => me.owned }}>
                <Show when={open()}>
                    <div style={{ position: "fixed", inset: 0, "z-index": 50, background: "var(--bg)" }}>
                        <Result
                            outcome={{
                                session,
                                run: page.kind === "checkpoint" ? passedRun(page.index, me.today.day) : null,
                                before: at(false),
                                after: at(true),
                            }}
                            pages={[pageOf(page)]}
                            actions={NEXT}
                            plans={account.plans()}
                            pi={props.pi}
                            overview={
                                page.kind === "checkpoint"
                                    ? { ...me, chests: [checkpointChest(page.index)] }
                                    : me
                            }
                            prefs={account.prefs()}
                            onPrefer={account.prefer}
                            onClaim={nothing}
                            onChests={nothing}
                            opening={false}
                            unsaved={false}
                            onSaveAgain={nothing}
                            onStart={nothing}
                            onDone={() => setOpen(false)}
                        />
                    </div>
                </Show>
            </Sharing.Provider>
        </Wearing.Provider>
    );
}
