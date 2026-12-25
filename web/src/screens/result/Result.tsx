import type { Activity, Chest, Overview, PiDigits, Plans, Quest } from "@spidrun/core";
import { createSignal, Show } from "solid-js";

import type { Outcome } from "../../account/account";
import { goAway } from "../../lib/motion";
import { Rho } from "../../ui/Rho";
import { partsOf } from "../learn/Node";
import { type Action, NEXT, type ResultPage, type ResultProps } from "./endings";
import { LearnedPage } from "./LearnedPage";
import { LevelPage } from "./LevelPage";
import { OfferPage } from "./OfferPage";
import { Page } from "./Page";
import { QuestPage } from "./QuestPage";
import { RaisesPage } from "./RaisesPage";
import { SlipPage } from "./SlipPage";
import { StreakPage } from "./StreakPage";
import { Tally } from "./Tally";

interface Props {
    outcome: Outcome;
    pages: readonly ResultPage[];
    /** What can follow, on the last page. */
    actions: readonly Action[];
    plans: Plans;
    pi: PiDigits;
    /** As it is by now; `outcome` stays as it was when the session ended. */
    overview: Overview;
    onClaim: (quest: Quest) => void;
    onChests: (chests: readonly Chest[]) => void;
    /** A chest is being opened in front of it. */
    opening: boolean;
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

        try {
            setAt(at() + 1);
        } finally {
            back();
            isGoing = false;
        }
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
                            return <Page {...own} words={page} art={<Rho mood={page.mood} />} />;
                        case "offer":
                            return (
                                <OfferPage
                                    {...own}
                                    words={page}
                                    chunk={page.chunk}
                                    section={page.section}
                                    plans={plans}
                                    pi={props.pi}
                                />
                            );
                        case "slip":
                            return (
                                <SlipPage
                                    {...own}
                                    words={page}
                                    position={page.position}
                                    furthest={page.furthest}
                                    plans={plans}
                                    pi={props.pi}
                                />
                            );
                        case "learned":
                            return (
                                <LearnedPage
                                    {...own}
                                    chunk={page.chunk}
                                    text={page.text}
                                    parts={partsOf(plans, page.chunk, () => 1)}
                                    pi={props.pi}
                                    chests={props.overview.chests}
                                    onChests={props.onChests}
                                    opening={props.opening}
                                />
                            );
                        case "level":
                            return (
                                <LevelPage
                                    {...own}
                                    pi={props.pi}
                                    doubled={own.outcome.run?.boosted?.xp !== undefined}
                                />
                            );
                        case "raises":
                            return <RaisesPage {...own} raises={page.raises} />;
                        case "streak":
                            return <StreakPage {...own} pi={props.pi} />;
                        case "quests":
                            return <QuestPage {...own} overview={props.overview} onClaim={props.onClaim} />;
                    }
                }}
            </Show>
        </div>
    );
}
