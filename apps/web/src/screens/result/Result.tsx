import type { Activity, Overview, PiDigits, Plans, Quest } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import type { Outcome } from "../../account/account";
import { slipWords } from "../../dev/designs/slipWords";
import { goAway } from "../../lib/motion";
import { Rho } from "../../ui/Rho";
import { ChunkFace, partsOf } from "../learn/Node";
import { type Action, NEXT, type ResultPage, type ResultProps } from "./endings";
import type { Spot } from "./gather";
import { LevelPage } from "./LevelPage";
import { MedalPage } from "./MedalPage";
import { Page } from "./Page";
import { QuestPage } from "./QuestPage";
import { StreakPage } from "./StreakPage";
import { Tally } from "./Tally";

interface Props {
    outcome: Outcome;
    pages: readonly ResultPage[];
    /** What can follow, on the last page. */
    actions: readonly Action[];
    plans: Plans;
    pi: PiDigits;
    /** Where the digits of a learned chunk were on the run's own screen. */
    spots: readonly Spot[];
    /** As it is by now; `outcome` stays as it was when the session ended. */
    overview: Overview;
    onClaim: (quest: Quest) => void;
    unsaved: boolean;
    onSaveAgain: () => void;
    onStart: (activity: Activity) => void;
    onDone: () => void;
}

/** Everything a session came to, one page at a time. What can follow it is on the last one. */
export function Result(props: Props) {
    const { outcome, pages, plans } = props;
    const [at, setAt] = createSignal(0);
    let holder!: HTMLDivElement;
    let isGoing = false;

    const next = async (): Promise<void> => {
        if (isGoing) {
            return;
        }

        isGoing = true;
        const back = await goAway(holder);
        setAt(at() + 1);
        back();
        isGoing = false;
    };

    const common = (index: number): ResultProps => {
        const isLast = index === pages.length - 1;

        return {
            outcome,
            get unsaved() {
                return props.unsaved;
            },
            actions: isLast ? props.actions : NEXT,
            onSaveAgain: props.onSaveAgain,
            onStart: props.onStart,
            onDone: isLast ? props.onDone : () => void next(),
        };
    };

    return (
        <div ref={holder}>
            <Show when={pages[at()]} keyed>
                {(page) => {
                    const own = common(at());

                    switch (page.kind) {
                        case "tally":
                            return <Tally {...own} words={page} pi={props.pi} />;
                        case "page":
                            return (
                                <Page
                                    {...own}
                                    words={page}
                                    run={outcome.run}
                                    art={<Rho mood={page.mood} />}
                                />
                            );
                        case "offer":
                            return (
                                <Page
                                    {...own}
                                    words={page}
                                    // It is about what comes next, not about how the session went.
                                    run={null}
                                    art={
                                        <ChunkFace
                                            chunk={page.chunk}
                                            state="now"
                                            parts={partsOf(plans, page.chunk, () => 1)}
                                        />
                                    }
                                />
                            );
                        case "medal":
                            return (
                                <MedalPage {...own} text={page.text} spots={at() === 0 ? props.spots : []} />
                            );
                        case "level":
                            return (
                                <LevelPage
                                    {...own}
                                    pi={props.pi}
                                    doubled={own.outcome.run?.boosted?.xp !== undefined}
                                />
                            );
                        case "streak":
                            return <StreakPage {...own} pi={props.pi} />;
                        case "quests":
                            return <QuestPage {...own} overview={props.overview} onClaim={props.onClaim} />;
                        default:
                            return __DEV_UI__ ? (
                                <Page
                                    {...own}
                                    actions={slipWords(outcome, props.pi).actions}
                                    words={slipWords(outcome, props.pi)}
                                    run={outcome.run}
                                    art={<Rho mood="thinking" />}
                                />
                            ) : null;
                    }
                }}
            </Show>
        </div>
    );
}
