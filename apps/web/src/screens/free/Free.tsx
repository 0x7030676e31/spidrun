import { type Activity, CHUNK, type Overview, type PiDigits } from "@spidrun/core";
import { createSignal } from "solid-js";

import { count } from "../../lib/format";
import { Choices } from "../../ui/Choices";
import { NumberSheet } from "../../ui/NumberSheet";
import { SetupPage } from "../../ui/SetupPage";

/** What is picked. `own` and `aim` are what the player typed, both counted from the start of pi. */
interface Setup {
    from: "start" | "learned" | "own";
    own: number | null;
    to: "none" | "mine" | "own";
    aim: number | null;
}

const FIRST: Setup = { from: "start", own: null, to: "none", aim: null };

interface FreeProps {
    overview: Overview;
    /** The one from the profile, once it was picked. */
    goal: number | null;
    pi: PiDigits;
    onStart: (activity: Activity) => void;
    onBack: () => void;
}

/** Before free practice: the digit to start after, and the one to reach, if any. */
export function Free(props: FreeProps) {
    const [setup, setSetup] = createSignal<Setup>(FIRST);
    const [asking, setAsking] = createSignal<"from" | "to" | null>(null);
    const last = props.pi.length;
    const learned = () => Math.min(last - 1, props.overview.learning.learned * CHUNK);

    const from = (): Setup["from"] => {
        const { from, own } = setup();

        return (from === "learned" && learned() === 0) || (from === "own" && (own === null || own >= last))
            ? "start"
            : from;
    };
    const after = () => (from() === "own" ? (setup().own ?? 0) : from() === "learned" ? learned() : 0);
    /** A goal at or before the start can't be reached, so it waits until it can again. */
    const typedAim = () => {
        const { aim } = setup();

        return aim !== null && aim > after() && aim <= last ? aim : null;
    };
    const myAim = () => {
        const { goal } = props;

        return goal !== null && goal > after() && goal <= last ? goal : null;
    };
    const aim = () => (setup().to === "own" ? typedAim() : setup().to === "mine" ? myAim() : null);

    return (
        <>
            <SetupPage
                title="Free practice"
                mood="happy"
                text="No lives, no clock to beat. Peek whenever you're stuck."
                onStart={() => props.onStart({ mode: "free", after: after(), aim: aim() })}
                onBack={props.onBack}
            >
                <Choices
                    title="Start after"
                    picked={from()}
                    choices={[
                        { id: "start", name: "The beginning", value: "3." },
                        ...(learned() > 0
                            ? ([
                                  { id: "learned", name: "What you've learned", value: count(learned()) },
                              ] as const)
                            : []),
                        {
                            id: "own",
                            name: "Another digit",
                            value: count(setup().own ?? 0),
                            asks: setup().own === null,
                        },
                    ]}
                    onPick={(id) => (id === "own" ? setAsking("from") : setSetup({ ...setup(), from: id }))}
                />
                <Choices
                    title="Goal"
                    picked={aim() === null ? "none" : setup().to}
                    choices={[
                        { id: "none", name: "No goal" },
                        ...(props.goal !== null
                            ? ([
                                  {
                                      id: "mine",
                                      name: "Your goal",
                                      value: count(props.goal),
                                      off: myAim() === null,
                                  },
                              ] as const)
                            : []),
                        {
                            id: "own",
                            name: props.goal === null ? "A digit to reach" : "Another goal",
                            value: count(typedAim() ?? 0),
                            asks: typedAim() === null,
                        },
                    ]}
                    onPick={(id) => (id === "own" ? setAsking("to") : setSetup({ ...setup(), to: id }))}
                />
            </SetupPage>
            <NumberSheet
                open={asking() === "from"}
                title="Start after digit"
                now={after()}
                least={0}
                most={last - 1}
                says={(n) =>
                    n === null ? "How many digits to skip." : `You type from digit ${count(n + 1)}`
                }
                onPick={(own) => {
                    setSetup({ ...setup(), from: "own", own });
                    setAsking(null);
                }}
                onClose={() => setAsking(null)}
            />
            <NumberSheet
                open={asking() === "to"}
                title="Goal"
                now={typedAim() ?? Math.min(last, after() + CHUNK)}
                least={after() + 1}
                most={last}
                says={(n) =>
                    n === null
                        ? "Which digit you want to reach."
                        : n > after()
                          ? `${count(n - after())} to type`
                          : `You start after ${count(after())}, so pick more than that`
                }
                onPick={(picked) => {
                    setSetup({ ...setup(), to: "own", aim: picked });
                    setAsking(null);
                }}
                onClose={() => setAsking(null)}
            />
        </>
    );
}
