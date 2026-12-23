import type { Prefs } from "@spidrun/core";
import { onMount, Show } from "solid-js";

import { canBuzz, feedback } from "../../lib/feedback";
import { comeIn } from "../../lib/motion";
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
import { KeysIcon, NextIcon } from "../../ui/icons";
import { Segments } from "../../ui/Segments";
import { Switch } from "../../ui/Switch";
import scroll from "../home/Page.module.scss";
import { Colors } from "./Colors";
import { INPUT_NAMES } from "./Keyboard";
import { PageHead } from "./PageHead";
import rows from "./Rows.module.scss";
import styles from "./Settings.module.scss";
import { Slider } from "./Slider";

const THEME_NAMES = { system: "Device", light: "Light", dark: "Dark" } as const;

interface SettingsProps {
    prefs: Prefs;
    onPrefer: (change: Partial<Prefs>) => void;
    onKeyboard: () => void;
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
                            <KeysIcon />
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
                            text="How far it still is, in Ranked"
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
            </div>
        </main>
    );
}
