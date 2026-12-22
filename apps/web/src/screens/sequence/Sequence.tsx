import { type Activity, CHUNK, type Overview, type PiDigits, PROMPT, promptRoom } from "@spidrun/core";
import { createSignal } from "solid-js";

import { count } from "../../lib/format";
import { rememberAs } from "../../lib/remember";
import { Choices } from "../../ui/Choices";
import { NumberSheet } from "../../ui/NumberSheet";
import { Segments } from "../../ui/Segments";
import { SetupPage } from "../../ui/SetupPage";
import { Switch } from "../../ui/Switch";

const COUNTS = [5, 10, 20] as const;

/** How it was last set up. `own` is what the player typed: the digit it starts after and the last one it asks for. */
interface Kept {
    from: "learned" | "own";
    own: readonly [after: number, to: number] | null;
    count: (typeof COUNTS)[number];
    weak: boolean;
}

const FIRST: Kept = { from: "learned", own: null, count: 10, weak: true };

function readKept(value: unknown): Kept | null {
    if (typeof value !== "object" || value === null) {
        return null;
    }

    const { from, own, count, weak } = { ...FIRST, ...value };
    const isPart =
        own === null || (Array.isArray(own) && own.length === 2 && own.every((n) => Number.isInteger(n)));

    return ["learned", "own"].includes(from) && isPart && COUNTS.includes(count) && typeof weak === "boolean"
        ? { from, own, count, weak }
        : null;
}

interface SequenceProps {
    overview: Overview;
    pi: PiDigits;
    onStart: (activity: Activity) => void;
    onBack: () => void;
}

/** Before a sequence: which digits it asks for, and how many times. */
export function Sequence(props: SequenceProps) {
    const [kept, setKept] = rememberAs("sequence", FIRST, readKept);
    const [asking, setAsking] = createSignal<"from" | "to" | null>(null);
    /** The start of a new part, until its end is typed too. */
    const [start, setStart] = createSignal(0);
    const last = props.pi.length;
    const learned = () => Math.min(last, props.overview.learning.learned * CHUNK);

    const own = () => {
        const { own } = kept();

        return own && own[0] >= 0 && own[1] <= last && promptRoom(...own) ? own : null;
    };
    const from = () => (own() ? kept().from : "learned");
    const part = (): readonly [number, number] =>
        (from() === "own" ? own() : null) ?? [0, Math.max(CHUNK, learned())];
    /** Ten are shown before ten are asked for. */
    const least = () => Math.max(2 * PROMPT, start() + PROMPT);

    return (
        <>
            <SetupPage
                title="Complete the sequence"
                mood="happy"
                text="You see ten digits of pi and type the ten that follow."
                onStart={() => {
                    const [after, to] = part();
                    props.onStart({ mode: "sequence", after, to, count: kept().count, weak: kept().weak });
                }}
                onBack={props.onBack}
            >
                <Choices
                    title="Digits from"
                    picked={from()}
                    choices={[
                        {
                            id: "learned",
                            name: learned() > 0 ? "What you've learned" : "The first chunk",
                            value: `1–${count(Math.max(CHUNK, learned()))}`,
                        },
                        {
                            id: "own",
                            name: "Another part",
                            value: `${count((own()?.[0] ?? 0) + 1)}–${count(own()?.[1] ?? 0)}`,
                            asks: own() === null,
                        },
                    ]}
                    onPick={(id) => (id === "own" ? setAsking("from") : setKept({ ...kept(), from: id }))}
                />
                <Segments
                    title="How many"
                    options={COUNTS}
                    picked={kept().count}
                    onPick={(count) => setKept({ ...kept(), count })}
                />
                <Switch
                    name="More where you slip"
                    on={kept().weak}
                    onChange={(weak) => setKept({ ...kept(), weak })}
                />
            </SetupPage>
            <NumberSheet
                open={asking() === "from"}
                title="Start after digit"
                now={own()?.[0] ?? 0}
                least={0}
                most={last - PROMPT}
                says={(n) => (n === null ? "Where the part you want begins." : `From digit ${count(n + 1)}`)}
                onPick={(after) => {
                    setStart(after);
                    setAsking("to");
                }}
                onClose={() => setAsking(null)}
            />
            <NumberSheet
                open={asking() === "to"}
                title="Up to digit"
                now={Math.min(last, Math.max(least(), start() + CHUNK))}
                least={least()}
                most={last}
                says={(n) =>
                    n === null
                        ? `At least ${count(least())}, so there are ten to ask for.`
                        : n < least()
                          ? `Has to be ${count(least())} or more`
                          : `${count(n - start())} digits to pick from`
                }
                onPick={(to) => {
                    setKept({ ...kept(), from: "own", own: [start(), to] });
                    setAsking(null);
                }}
                onClose={() => setAsking(null)}
            />
        </>
    );
}
