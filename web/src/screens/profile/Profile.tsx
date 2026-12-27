import {
    claimable,
    digitsLearned,
    type Overview,
    type PiDigits,
    type Plans,
    type Prefs,
} from "@spidrun/core";
import { onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { comeIn } from "../../lib/motion";
import { boosterCount, chestCount } from "../../lib/rewardWords";
import { hasSidebar } from "../../lib/screen";
import type { SyncWords } from "../../lib/syncWords";
import { outside } from "../../outside/plugin";
import { type Person, PROVIDERS } from "../../sync/identity";
import { Bar } from "../../ui/Bar";
import { Gem } from "../../ui/Gem";
import { AwardIcon, GearIcon, GiftIcon, NextIcon, PersonIcon, ShirtIcon, WidgetsIcon } from "../../ui/icons";
import { onEscape } from "../../ui/onKey";
import { Rho } from "../../ui/Rho";
import { Tile } from "../../ui/Tile";
import scroll from "../home/Page.module.scss";
import { GoalCard } from "../journey/GoalCard";
import { Medals } from "../medals/Medals";
import { ShareButton } from "../share/ShareButton";
import styles from "./Profile.module.scss";
import rows from "./Rows.module.scss";

/** Names with more letters are written smaller. */
const SHORT = 14;

interface ProfileProps {
    overview: Overview;
    plans: Plans;
    prefs: Prefs;
    pi: PiDigits;
    /** Null for a guest. */
    person: Person | null;
    /** What to tell about the copy in the account. Null when all is well. */
    sync: SyncWords | null;
    canSignIn: boolean;
    /** Goes to a chunk on the path. */
    onVisit: (chunk: number) => void;
    onOpen: (
        place:
            | "levels"
            | "goal"
            | "achievements"
            | "inventory"
            | "wardrobe"
            | "widgets"
            | "settings"
            | "account"
            | null,
    ) => void;
}

/** Everything about the player that isn't about one day or one run. */
export function Profile(props: ProfileProps) {
    let page!: HTMLElement;
    const name = () => props.person?.name ?? "Your profile";
    const level = () => props.overview.level;
    const learned = () => digitsLearned(props.overview.learning, props.plans);
    /** What the inventory is worth opening for. */
    const inside = (): string => {
        const { chests, boosters } = props.overview;

        return chests.length > 0
            ? chestCount(chests.length)
            : boosters.held.length > 0
              ? boosterCount(boosters.held.length)
              : "";
    };

    const toClaim = () => props.overview.achievements.reduce((sum, one) => sum + claimable(one).length, 0);

    onMount(() => {
        for (const [i, part] of [...page.children].entries()) {
            comeIn(part, 60 + 40 * i, "translateY(14px)", 260);
        }
    });

    onEscape(() => props.onOpen(null));

    return (
        <main ref={page} class={`${scroll.page} ${styles.profile}`}>
            <div class={styles.who}>
                <section class={styles.card}>
                    <div class={styles.tools}>
                        <Show when={props.overview.best.ranked + learned() > 0}>
                            <ShareButton
                                what={{
                                    kind: "me",
                                    best: props.overview.best.ranked,
                                    learned: learned(),
                                    level: level().level,
                                    streak: props.overview.streak,
                                }}
                            />
                        </Show>
                        <Show when={!hasSidebar()}>
                            <button
                                type="button"
                                aria-label="Settings"
                                onClick={() => props.onOpen("settings")}
                            >
                                <GearIcon />
                            </button>
                        </Show>
                    </div>
                    <button
                        type="button"
                        class={styles.stage}
                        aria-label="Dress Rho"
                        onClick={() => props.onOpen("wardrobe")}
                    >
                        <Rho mood="happy" />
                    </button>
                    <h1 data-long={name().length > SHORT || undefined}>{name()}</h1>
                    <p>{count(learned())} digits learned</p>
                    <button type="button" class={styles.level} onClick={() => props.onOpen("levels")}>
                        <span class={styles.gem}>
                            <Gem level={level().level} />
                        </span>
                        <span class={styles.far}>
                            <b>Level {count(level().level)}</b>
                            <em>{count(level().needs - level().into)} XP to go</em>
                            <Bar share={level().into / level().needs} />
                        </span>
                        <NextIcon />
                    </button>
                </section>
                <GoalCard
                    overview={props.overview}
                    prefs={props.prefs}
                    low
                    onOpen={() => props.onOpen("goal")}
                />
            </div>
            <Medals medals={props.overview.medals} pi={props.pi} onVisit={props.onVisit} />
            <section class={rows.rows}>
                <button type="button" onClick={() => props.onOpen("achievements")}>
                    <Tile color="#ffb000">
                        <AwardIcon />
                    </Tile>
                    <span class={styles.named}>
                        <b>Achievements</b>
                        <Show when={toClaim()}>{(steps) => <em>{count(steps())} to claim</em>}</Show>
                    </span>
                    <NextIcon />
                </button>
                <button type="button" onClick={() => props.onOpen("wardrobe")}>
                    <Tile color="#ff6fa8">
                        <ShirtIcon />
                    </Tile>
                    <b class={rows.two}>Wardrobe</b>
                    <NextIcon />
                </button>
                <button type="button" onClick={() => props.onOpen("inventory")}>
                    <Tile color="#ee7d22">
                        <GiftIcon />
                    </Tile>
                    <span class={styles.named}>
                        <b>Inventory</b>
                        <Show when={inside()}>{(words) => <em>{words()}</em>}</Show>
                    </span>
                    <NextIcon />
                </button>
                <Show when={outside()}>
                    <button type="button" onClick={() => props.onOpen("widgets")}>
                        <Tile color="#1cb0f6">
                            <WidgetsIcon />
                        </Tile>
                        <b class={rows.two}>Widgets</b>
                        <NextIcon />
                    </button>
                </Show>
            </section>
            <Show when={props.canSignIn}>
                <section class={rows.rows}>
                    <button type="button" onClick={() => props.onOpen("account")}>
                        <Tile color="#1cb0f6">
                            <PersonIcon />
                        </Tile>
                        <span class={rows.two}>
                            <b>Account</b>
                            <Show when={props.person}>
                                {(person) => (
                                    <small data-trouble={props.sync?.trouble ?? undefined}>
                                        {props.sync?.title ??
                                            `Signed in with ${PROVIDERS[person().provider]}`}
                                    </small>
                                )}
                            </Show>
                        </span>
                        <Show when={!props.person}>
                            <em>Sign in</em>
                        </Show>
                        <NextIcon />
                    </button>
                </section>
            </Show>
        </main>
    );
}
