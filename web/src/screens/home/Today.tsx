import {
    type Activity,
    addDays,
    nextUp,
    type Overview,
    type PiDigits,
    type Plans,
    planFor,
    reviewDue,
    sectionShare,
    sectionsOf,
} from "@spidrun/core";
import { createMemo, For, type JSX, Show } from "solid-js";

import { count } from "../../lib/format";
import { isPiDay } from "../../lib/piDay";
import { firstStep, nextStep, whyReview } from "../../lib/words";
import { Bars } from "../../ui/Bar";
import { NextIcon, TickIcon } from "../../ui/icons";
import { Rho } from "../../ui/Rho";
import { type QuestActions, Quests } from "../quests/Quests";
import type { Place } from "./Home";
import scroll from "./Page.module.scss";
import { PiDay } from "./PiDay";
import styles from "./Today.module.scss";

interface TodayProps extends QuestActions {
    overview: Overview;
    plans: Plans;
    pi: PiDigits;
    onStart: (activity: Activity) => void;
    onOpen: (place: Place) => void;
}

/** A lesson or the goal keeps the streak. When one of them is done, the other is what's next. */
function greeting({ fresh, today, streak, forgiven }: Overview): { title: string; text: string } {
    if (fresh) {
        return { title: "Hi, I'm Rho", text: "Let's learn some pi together." };
    }

    if (today.lesson && today.reached) {
        return { title: "All done for today!", text: "Both your lesson and your goal. The rest is for fun." };
    }

    if (today.lesson) {
        return {
            title: "Lesson done!",
            text: `Your streak is safe. Can you reach ${count(today.goal)} in Ranked too?`,
        };
    }

    if (today.reached) {
        return { title: "Goal reached!", text: "Your streak is safe. A lesson gets you further next time." };
    }

    const ways = `A lesson or ${count(today.goal)} digits in Ranked`;
    const wasFrozen = forgiven.has(addDays(today.day, -1));

    return streak > 0
        ? {
              title: wasFrozen ? "A freeze kept your streak" : "Keep your streak",
              text: `${ways} makes it day ${count(streak + 1)}.`,
          }
        : { title: "Start a streak", text: `${ways} is enough.` };
}

function rankedWords({ today }: Overview): string {
    if (today.reached) {
        return `Goal reached, best today ${count(today.best)}`;
    }

    return today.best > 0
        ? `Goal ${count(today.goal)}, best today ${count(today.best)}`
        : `Today's goal is ${count(today.goal)}`;
}

type CardKind = "review" | "lesson" | "ranked" | "mercy";

/** Who you are today, the green card for the next step, and the rest quiet under it. */
export function Today(props: TodayProps) {
    const me = () => props.overview;
    const next = () => nextUp(me().learning, props.plans);
    const step = () => nextStep(next(), props.plans);
    const isFirst = () => me().learning.learned === 0 && me().learning.clean.length === 0;
    const said = () => (isFirst() ? firstStep(props.plans) : step());

    const due = () => reviewDue(me().recall, me().today.day);
    const isReviewFirst = () => due()?.isFirst ?? false;
    /** The green card: a review that is due, or else what today still misses. */
    const main = (): CardKind => {
        const { lesson, reached } = me().today;

        return isReviewFirst() ? "review" : !lesson ? "lesson" : !reached ? "ranked" : "mercy";
    };

    /** The green one first. No Mercy is only here as that one. */
    const order = createMemo(
        (): CardKind[] => {
            const rest: CardKind[] = [
                "lesson",
                ...(due() ? ["review" as const] : []),
                ...(me().fresh ? [] : ["ranked" as const]),
            ];

            return [main(), ...rest.filter((kind) => kind !== main())];
        },
        [],
        { equals: (a, b) => a.join() === b.join() },
    );

    const shares = (): number[] => {
        const up = next();

        return up.kind === "lesson" && !isFirst()
            ? sectionsOf(planFor(props.plans, up.chunk), up.chunk).map((groups) =>
                  sectionShare(groups, me().learning.clean),
              )
            : [];
    };

    const cards: Record<CardKind, () => JSX.Element> = {
        review: () => (
            <Show when={due()}>
                {(review) => (
                    <Card
                        main={main() === "review"}
                        title={`Review chunk ${count(review().chunk.chunk)}`}
                        text={review().chunk.weak ? whyReview(review().chunk, me().today.day) : "Due today"}
                        onPress={() => props.onStart({ mode: "review", chunk: review().chunk.chunk })}
                    />
                )}
            </Show>
        ),
        lesson: () => (
            <Card
                main={main() === "lesson"}
                done={me().today.lesson}
                title={said().title}
                text={said().text}
                onPress={() => props.onStart(step().activity)}
            >
                <Show when={shares().length > 1}>
                    <span class={styles.sections}>
                        <Bars parts={shares().map((share) => ({ share, digits: 1 }))} size="thin" />
                    </span>
                </Show>
            </Card>
        ),
        ranked: () => (
            <Card
                main={main() === "ranked"}
                done={me().today.reached}
                title="Ranked"
                text={rankedWords(me())}
                onPress={() => props.onOpen("room")}
            />
        ),
        mercy: () => (
            <Card
                main
                title="No Mercy"
                text={
                    me().best.mercy > 0
                        ? `One mistake and it's over. Your best is ${count(me().best.mercy)}.`
                        : "One mistake and it's over."
                }
                onPress={() => props.onOpen("mercy")}
            />
        ),
    };

    return (
        <main class={`${scroll.page} ${styles.today}`}>
            <Show
                when={isPiDay(me().today.day)}
                fallback={
                    <section class={styles.hello}>
                        <Rho mood={me().fresh ? "waving" : me().today.done ? "cheer" : "happy"} />
                        <div>
                            <h1>{greeting(me()).title}</h1>
                            <p>{greeting(me()).text}</p>
                        </div>
                    </section>
                }
            >
                <PiDay day={me().today.day} digits={me().today.digits} isFresh={me().fresh} pi={props.pi} />
            </Show>
            <For each={order()}>{(kind) => cards[kind]()}</For>
            <Show
                when={!me().fresh}
                fallback={
                    <button type="button" class={styles.know} onClick={() => props.onOpen("known")}>
                        I already know some digits
                    </button>
                }
            >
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
    /** Done today, though it can be opened again. */
    done?: boolean;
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
            <Show when={props.done} fallback={<NextIcon />}>
                <span class={styles.done} role="img" aria-label="Done today">
                    <TickIcon />
                </span>
            </Show>
        </button>
    );
}
