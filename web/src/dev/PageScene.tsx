import {
    addDays,
    chestsFrom,
    levelAt,
    levelPay,
    type Overview,
    type PiDigits,
    startSession,
} from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import type { Account } from "../account/account";
import { NEXT } from "../screens/result/endings";
import { Result } from "../screens/result/Result";
import { Sharing } from "../screens/share/ShareSheet";
import { Wearing } from "../ui/Rho";
import type { Scene } from "./scenes";

const nothing = (): void => {};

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
            : page.kind === "goal" || page.kind === "earned"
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
                            outcome={{ session, run: null, before: at(false), after: at(true) }}
                            pages={[
                                page.kind === "goal" || page.kind === "earned" ? page : { kind: page.kind },
                            ]}
                            actions={NEXT}
                            plans={account.plans()}
                            pi={props.pi}
                            overview={me}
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
