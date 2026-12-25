import {
    type Activity,
    addDays,
    nextUp,
    type Overview,
    type Plans,
    planFor,
    reviewDue,
    sectionShare,
    sectionsOf,
} from "@spidrun/core";
import { Index, type JSX, Show } from "solid-js";

import { count } from "../../lib/format";
import { firstStep, goalWords, nextStep, whyReview } from "../../lib/words";
import { NextIcon } from "../../ui/icons";
import { Rho } from "../../ui/Rho";
import { type QuestActions, Quests } from "../quests/Quests";
import type { Place } from "./Home";
import scroll from "./Page.module.scss";
import styles from "./Today.module.scss";

interface TodayProps extends QuestActions {
    overview: Overview;
    plans: Plans;
    onStart: (activity: Activity) => void;
    onOpen: (place: Place) => void;
}

function greeting({ fresh, today, streak, forgiven }: Overview): { title: string; text: string } {
    if (fresh) {
        return { title: "Hi, I'm Rho", text: "Let's learn some pi together." };
    }

    if (today.done) {
        return { title: "Done for today", text: "Your streak is safe. More is a bonus." };
    }

    const goal = `${goalWords(today.goal)} in Ranked or No Mercy`;
    const wasFrozen = forgiven.has(addDays(today.day, -1));

    return streak > 0
        ? {
              title: wasFrozen ? "A freeze kept your streak" : "Keep your streak",
              text: `${goal} for day ${count(streak + 1)}.`,
          }
        : { title: "Start a streak", text: `${goal}.` };
}

/** Who you are today, one card for the next step, and the rest quiet. */
export function Today(props: TodayProps) {
    const me = () => props.overview;
    const next = () => nextUp(me().learning, props.plans);
    const step = () => nextStep(next(), props.plans);
    const isFirst = () => me().learning.learned === 0 && me().learning.clean.length === 0;
    const said = () => (isFirst() ? firstStep(props.plans) : step());

    const due = () => reviewDue(me().recall, me().today.day);
    const isReviewFirst = () => due()?.isFirst ?? false;

    const shares = (): number[] => {
        const up = next();

        return up.kind === "lesson" && !isFirst()
            ? sectionsOf(planFor(props.plans, up.chunk), up.chunk).map((groups) =>
                  sectionShare(groups, me().learning.clean),
              )
            : [];
    };

    const reviewCard = ({ chunk, isFirst }: NonNullable<ReturnType<typeof reviewDue>>) => (
        <Card
            main={isFirst}
            title={`Review chunk ${count(chunk.chunk)}`}
            text={chunk.weak ? whyReview(chunk, me().today.day) : "Due today"}
            onPress={() => props.onStart({ mode: "review", chunk: chunk.chunk })}
        />
    );

    return (
        <main class={scroll.page}>
            <section class={styles.hello}>
                <Rho mood={me().fresh ? "waving" : me().today.done ? "cheer" : "happy"} />
                <div>
                    <h1>{greeting(me()).title}</h1>
                    <p>{greeting(me()).text}</p>
                </div>
            </section>
            <Show when={isReviewFirst() && due()}>{(review) => reviewCard(review())}</Show>
            <Card
                main={!isReviewFirst()}
                title={said().title}
                text={said().text}
                onPress={() => props.onStart(step().activity)}
            >
                <Show when={shares().length > 1}>
                    <span class={styles.sections} aria-hidden="true">
                        <Index each={shares()}>
                            {(share) => (
                                <i>
                                    <u style={{ transform: `scaleX(${share()})` }} />
                                </i>
                            )}
                        </Index>
                    </span>
                </Show>
            </Card>
            <Show when={!isReviewFirst() && due()}>{(review) => reviewCard(review())}</Show>
            <Show
                when={!me().fresh}
                fallback={
                    <button type="button" class={styles.know} onClick={() => props.onOpen("known")}>
                        I already know some digits
                    </button>
                }
            >
                <Card
                    title="Ranked"
                    text={
                        me().today.best > 0 ? `Best today ${count(me().today.best)}` : "How far can you get?"
                    }
                    onPress={() => props.onOpen("room")}
                />
            </Show>
            <Show when={!me().fresh}>
                <Quests
                    overview={me()}
                    lesson={step().activity}
                    onClaim={props.onClaim}
                    onClaimAll={props.onClaimAll}
                    swapFor={props.swapFor}
                    onSwap={props.onSwap}
                    onStart={props.onStart}
                    onOpen={props.onOpen}
                />
            </Show>
        </main>
    );
}

function Card(props: {
    main?: boolean;
    title: string;
    text: string;
    children?: JSX.Element;
    onPress: () => void;
}) {
    return (
        <button
            type="button"
            class={styles.card}
            data-main={props.main || undefined}
            onClick={() => props.onPress()}
        >
            <span>
                <b>{props.title}</b>
                <small>{props.text}</small>
                {props.children}
            </span>
            <NextIcon />
        </button>
    );
}
