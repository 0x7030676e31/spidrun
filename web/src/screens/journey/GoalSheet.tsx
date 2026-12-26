import { MOST_GOAL } from "@spidrun/core";

import { count } from "../../lib/format";
import { NumberSheet } from "../../ui/NumberSheet";

interface GoalSheetProps {
    open: boolean;
    goal: number;
    /** A goal is always further than this. */
    best: number;
    onPick: (goal: number) => void;
    onClose: () => void;
}

/** Asks how many digits the player wants to recite in one run. */
export function GoalSheet(props: GoalSheetProps) {
    const says = (typed: number | null): string => {
        if (typed === null) {
            return "Type how many digits you want to recite.";
        }

        if (props.best === 0) {
            return "";
        }

        return typed > props.best
            ? `${count(typed - props.best)} more than your best run`
            : `You've already done ${count(props.best)}`;
    };

    return (
        <NumberSheet
            open={props.open}
            title="Your goal"
            now={props.goal}
            least={props.best + 1}
            most={MOST_GOAL}
            says={says}
            onPick={props.onPick}
            onClose={props.onClose}
        />
    );
}
