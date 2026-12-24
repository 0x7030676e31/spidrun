import { CHECKPOINT_EVERY, CHUNK, type PiDigits } from "@spidrun/core";
import type { JSX } from "solid-js";

import { count } from "../../lib/format";
import type { IntroId } from "../../lib/intros";
import { EyeIcon } from "../../ui/icons";
import { Bronze, digitsFrom, Gate, KeyPath, Line, Lives, Mixed, Node, Parts, Round, Time } from "./art";

export const INTRO_NAMES: Record<IntroId, string> = {
    learn: "Lessons",
    pass: "The perfect pass",
    checkpoint: "Checkpoints",
    ranked: "Ranked",
    mercy: "No Mercy",
    free: "Free practice",
    review: "Review",
    sequence: "Complete the sequence",
};

interface Slide {
    title: string;
    text: string;
    art: () => JSX.Element;
}

/** What each kind of run is about, in a few pictures. `pi` gives them real digits. */
export function slidesFor(id: IntroId, pi: PiDigits): readonly Slide[] {
    const digits = (from: number, many: number): string => digitsFrom(pi, from, many);

    switch (id) {
        case "learn":
            return [
                {
                    title: "A few digits at a time",
                    text: "Copy them first. The path on the keys shows where your fingers go.",
                    art: () => (
                        <>
                            <Line typed={digits(1, 3)} shown={digits(4, 2)} />
                            <KeyPath digits={digits(1, 5)} />
                        </>
                    ),
                },
                {
                    title: "Then from memory",
                    text: "The same digits, but hidden. If you slip, they simply come again.",
                    art: () => <Line typed={digits(1, 3)} slots={2} />,
                },
                {
                    title: "A hundred make a chunk",
                    text: "Every section you finish fills part of its ring. At the end you type all 100 in one go.",
                    art: () => <Node chunk={1} />,
                },
            ];
        case "pass":
            return [
                {
                    title: "All 100 from memory",
                    text: "The whole chunk in one go, with nothing shown. There's no clock, so take your time.",
                    art: () => <Line typed={digits(1, 7)} slots={3} />,
                },
                {
                    title: "One slip ends it",
                    text: "You'll see what the digit was, and you can try again right away.",
                    art: () => <Line typed={digits(1, 5)} wrong={digits(6, 1) === "9" ? "8" : "9"} />,
                },
                {
                    title: "Then it's learned",
                    text: "The chunk gets its bronze medal and stays yours.",
                    art: () => <Bronze />,
                },
            ];
        case "checkpoint":
            return [
                {
                    title: "It opens the next thousand",
                    text: `There's a checkpoint after every ${CHECKPOINT_EVERY} chunks. Pass it, and you can go on with the ${count(CHECKPOINT_EVERY * CHUNK)} digits after it.`,
                    art: () => <Gate index={0} />,
                },
                {
                    title: "A part of each chunk",
                    text: "25 digits from every one of the ten, in mixed order.",
                    art: () => <Mixed chunks={[4, 9, 1, 7, 3]} />,
                },
                {
                    title: "Three lives",
                    text: "You can slip twice. The third slip ends it, and you can try again whenever you like.",
                    art: () => <Lives />,
                },
            ];
        case "ranked":
            return [
                {
                    title: "As far as you can",
                    text: "Type pi from its first digit. There's no time limit, only how far you get.",
                    art: () => <Line before="3." typed={digits(1, 6)} slots={2} />,
                },
                {
                    title: "Three lives",
                    text: "Every slip takes one. When the last one is gone, the run is over.",
                    art: () => <Lives />,
                },
            ];
        case "mercy":
            return [
                {
                    title: "One slip ends it",
                    text: "From the first digit again, but the first wrong one is the last.",
                    art: () => <Line typed={digits(1, 5)} wrong={digits(6, 1) === "9" ? "8" : "9"} />,
                },
                {
                    title: "Keep typing",
                    text: "Time runs out from your first digit on. Every right one gives some back, and it goes faster the further you get.",
                    art: () => <Time />,
                },
            ];
        case "free":
            return [
                {
                    title: "Start anywhere",
                    text: "Pick a digit and type on from there for as long as you like.",
                    art: () => <Line before={digits(998, 3)} typed={digits(1001, 5)} slots={2} />,
                },
                {
                    title: "Nothing to lose",
                    text: "There are no lives here. When you're stuck, Peek at the top right shows what comes next.",
                    art: () => (
                        <Round>
                            <EyeIcon />
                        </Round>
                    ),
                },
            ];
        case "review":
            return [
                {
                    title: "So you don't forget",
                    text: "Chunks you learned come back after a day, then after longer and longer breaks.",
                    art: () => <Node chunk={7} learned />,
                },
                {
                    title: "One long, three short",
                    text: "First a whole chunk, then ten digits from each of three others. There are no lives, and Peek is there.",
                    art: () => <Parts />,
                },
            ];
        case "sequence":
            return [
                {
                    title: "What comes next?",
                    text: "You see ten digits from somewhere in pi. Type the ten that follow.",
                    art: () => (
                        <>
                            <Line before={digits(21, 10)} />
                            <Line typed={digits(31, 4)} slots={6} />
                        </>
                    ),
                },
                {
                    title: "Slips are fine",
                    text: "There are no lives and no clock. Places that go wrong can come up more often.",
                    art: () => <Line typed={digits(31, 3)} wrong={digits(34, 1) === "8" ? "3" : "8"} />,
                },
            ];
    }
}
