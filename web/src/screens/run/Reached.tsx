import { type Session, waits } from "@spidrun/core";
import { Show } from "solid-js";

import { count } from "../../lib/format";
import { linger } from "../../lib/linger";
import { Button } from "../../ui/Button";
import { KeypadPanel } from "./KeypadPanel";

/** The goal is reached: the choice to stop there or type on. */
export function Reached(props: { session: Session; onCarryOn: () => void; onFinish: () => void }) {
    const aim = linger(() => (waits(props.session) ? (props.session.aim ?? null) : null), 180);

    return (
        <Show when={aim.shown()}>
            {(digits) => (
                <KeypadPanel going={aim.going()} late>
                    <h1>{count(digits())} reached!</h1>
                    <Button kind="main" onClick={() => props.onCarryOn()}>
                        Keep going
                    </Button>
                    <Button kind="quiet" onClick={() => props.onFinish()}>
                        Finish
                    </Button>
                </KeypadPanel>
            )}
        </Show>
    );
}
