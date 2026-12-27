import type { Prefs, Run } from "@spidrun/core";
import { onMount, Show } from "solid-js";

import { canBuzz, feedback } from "../../lib/feedback";
import { comeIn } from "../../lib/motion";
import { hasSidebar } from "../../lib/screen";
import {
    buzzStrength,
    input,
    padLook,
    setBuzzStrength,
    setShowsGoal,
    setShowsTime,
    setTheme,
    showsGoal,
    showsTime,
    THEMES,
    theme,
} from "../../lib/settings";
import { outside } from "../../outside/plugin";
import { About } from "../../ui/About";
import { BookIcon, KeysIcon, NextIcon } from "../../ui/icons";
import { Segments } from "../../ui/Segments";
import { Switch } from "../../ui/Switch";
import { Tile } from "../../ui/Tile";
import scroll from "../home/Page.module.scss";
import { Colors } from "./Colors";
import { INPUT_NAMES } from "./Keyboard";
import { PageHead } from "./PageHead";
import { Reminders } from "./Reminders";
import rows from "./Rows.module.scss";
import styles from "./Settings.module.scss";
import { Slider } from "./Slider";

const THEME_NAMES = { system: "Device", light: "Light", dark: "Dark" } as const;

interface SettingsProps {
    prefs: Prefs;
    runs: readonly Run[];
    onPrefer: (change: Partial<Prefs>) => void;
    onKeyboard: () => void;
    onHowTo: () => void;
    onBack: () => void;
}

export function Settings(props: SettingsProps) {
    let page!: HTMLDivElement;

    onMount(() => {
        for (const [i, part] of [...page.children].entries()) {
            comeIn(part, 40 + 40 * i, "translateY(14px)", 260);
        }
    });

    return (
        <main class={styles.settings}>
            <PageHead title="Settings" onBack={props.onBack} />
            <div ref={page} class={scroll.page}>
                <section>
                    <h2>Typing</h2>
                    <div class={rows.rows}>
                        <button type="button" onClick={() => props.onKeyboard()}>
                            <Tile color="#1cb0f6">
                                <KeysIcon />
                            </Tile>
                            <span class={rows.two}>
                                <b>Keyboard</b>
                                <small>
                                    {INPUT_NAMES[input()]}, {padLook().order === "phone" ? "1 2 3" : "7 8 9"}{" "}
                                    on top
                                </small>
                            </span>
                            <NextIcon />
                        </button>
                        <Switch
                            inRows
                            name="Show the time"
                            text="While you type; the result always has it"
                            on={showsTime()}
                            onChange={setShowsTime}
                        />
                        <Switch
                            inRows
                            name="Show goal progress"
                            text="A thin bar at the top, in Ranked"
                            on={showsGoal()}
                            onChange={setShowsGoal}
                        />
                    </div>
                </section>
                <section>
                    <h2>App color</h2>
                    <Colors picked={props.prefs.color} onPick={(color) => props.onPrefer({ color })} />
                </section>
                <section>
                    <h2>Theme</h2>
                    <Segments
                        title="Theme"
                        bare
                        options={THEMES}
                        name={(id) => THEME_NAMES[id]}
                        picked={theme()}
                        onPick={setTheme}
                    />
                </section>
                <Show when={canBuzz()}>
                    <section>
                        <h2>Vibration</h2>
                        <Slider
                            name="Strength"
                            value={buzzStrength()}
                            onChange={setBuzzStrength}
                            onSettle={() => feedback("test")}
                        />
                    </section>
                </Show>
                <Show when={outside()}>
                    <section>
                        <h2>Reminders</h2>
                        <Reminders runs={props.runs} />
                    </section>
                </Show>
                <section>
                    <h2>Help</h2>
                    <div class={rows.rows}>
                        <button type="button" onClick={() => props.onHowTo()}>
                            <Tile color="#58cc02">
                                <BookIcon />
                            </Tile>
                            <span class={rows.two}>
                                <b>How it works</b>
                                <small>Every mode, explained</small>
                            </span>
                            <NextIcon />
                        </button>
                    </div>
                </section>
                <Show when={!hasSidebar()}>
                    <About />
                </Show>
            </div>
        </main>
    );
}
