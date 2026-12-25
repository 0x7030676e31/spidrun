import { addDays, levelAt, type Overview, type PiDigits, startSession } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import type { Account } from "../account/account";
import { NEXT } from "../screens/result/endings";
import { Result } from "../screens/result/Result";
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

    const at = (isAfter: boolean): Overview =>
        page.kind === "level"
            ? { ...me, level: levelAt(page.xp[isAfter ? 1 : 0]) }
            : {
                  ...me,
                  streak: isAfter ? page.days : page.days - 1,
                  longest: isAfter ? page.days : page.days - 1,
                  forgiven: new Set(page.frozen?.map((back) => addDays(me.today.day, -back))),
                  today: { ...me.today, done: isAfter },
              };

    return (
        <Wearing.Provider value={account.worn}>
            <Show when={open()}>
                <div style={{ position: "fixed", inset: 0, "z-index": 50, background: "var(--bg)" }}>
                    <Result
                        outcome={{ session, run: null, before: at(false), after: at(true) }}
                        pages={[{ kind: page.kind }]}
                        actions={NEXT}
                        plans={account.plans()}
                        pi={props.pi}
                        overview={me}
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
        </Wearing.Provider>
    );
}
