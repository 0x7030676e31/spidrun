import {
    type InputStyle,
    type KeypadHand,
    type KeypadKind,
    type KeypadSize,
    type KeyShape,
    PALETTES,
    type Palette,
    type Profile,
    type RebaseResult,
    ROLLOVER_MAX_HOUR,
    type RolloverResult,
    rebaseReferenceBest,
    requestRolloverChange,
    type Theme,
    type VibrationLevel,
    type ZeroPosition,
} from "@spidrun/core";
import { createSignal, createUniqueId, For, type JSX, type ParentProps, Show } from "solid-js";

import KeypadPreview from "../components/KeypadPreview/KeypadPreview";
import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page from "../components/Page/Page";
import Select from "../components/Select/Select";
import SourceLinks from "../components/SourceLinks/SourceLinks";
import { scaleVibration, vibrate } from "../lib/haptics";
import { isNative } from "../lib/platform";
import { setStatusBarHidden, statusBarHidden } from "../lib/statusBar";
import { useUiFeedback } from "../lib/uiFeedback";
import { useAppState } from "../state/AppState";
import styles from "./Settings.module.scss";

interface CheckProps {
    label: string;
    checked: boolean;
    onChange(value: boolean): void;
}

function Check(p: CheckProps): JSX.Element {
    return (
        <label class={styles.check}>
            <input
                type="checkbox"
                checked={p.checked}
                onChange={(event) => p.onChange(event.currentTarget.checked)}
            />
            {p.label}
        </label>
    );
}

/** One setting's control with a line on what it does. */
function Setting(p: ParentProps<{ hint?: string }>): JSX.Element {
    return (
        <div class={styles.setting}>
            {p.children}
            <Show when={p.hint}>
                <p class={styles.hint}>{p.hint}</p>
            </Show>
        </div>
    );
}

interface SliderProps {
    preview?(level: number): void;
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    /** The value as words, read out and shown beside the label. */
    text: string;
    onChange(value: number): void;
}

function Slider(p: SliderProps): JSX.Element {
    const id = createUniqueId();
    const feedback = useUiFeedback();

    return (
        <div class={styles.slider}>
            <div class={styles.sliderHead}>
                <label for={id}>{p.label}</label>
                <output for={id}>{p.text}</output>
            </div>
            <input
                id={id}
                type="range"
                min={p.min}
                max={p.max}
                step={p.step}
                value={p.value}
                aria-valuetext={p.text}
                style={{ "--fill": String((p.value - p.min) / (p.max - p.min)) }}
                onChange={(event) => p.preview?.(Number(event.currentTarget.value))}
                onInput={(event) => {
                    p.onChange(Number(event.currentTarget.value));
                    if (!p.preview) feedback?.step();
                }}
            />
        </div>
    );
}

const THEME_NAMES: Record<Theme, string> = { system: "System", dark: "Dark", light: "Light" };
const PALETTE_NAMES: Record<Palette, string> = {
    lime: "Lime",
    ocean: "Ocean",
    ember: "Ember",
    grape: "Grape",
    rose: "Rose",
};
const KEYPAD_NAMES: Record<KeypadKind, string> = { phone: "Phone", calculator: "Calculator" };
const SIZE_NAMES: Record<KeypadSize, string> = { s: "Small", m: "Medium", l: "Large" };
const HAND_NAMES: Record<KeypadHand, string> = { left: "Left", center: "Center", right: "Right" };
const SHAPE_NAMES: Record<KeyShape, string> = { square: "Square", wide: "Stretched" };
const ZERO_NAMES: Record<ZeroPosition, string> = {
    middle: "Middle",
    left: "Left",
    right: "Right",
    wide: "Stretched",
};
const INPUT_NAMES: Record<InputStyle, string> = { classic: "Classic", runway: "Runway" };
const VIBRATION_NAMES: Record<VibrationLevel, string> = { 0: "Off", 1: "Light", 2: "Medium", 3: "Strong" };
const VIBRATION_LEVELS: readonly VibrationLevel[] = [0, 1, 2, 3];
const vibrationLevel = (n: number): VibrationLevel => VIBRATION_LEVELS.find((level) => level === n) ?? 0;

const hourName = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;
const DAY_END_HOURS = Array.from({ length: ROLLOVER_MAX_HOUR + 1 }, (_, h) => String(h));
const DAY_END_NAMES = Object.fromEntries(DAY_END_HOURS.map((h) => [h, hourName(Number(h))]));

function rolloverMessage(result: Exclude<RolloverResult, { ok: true }>): string {
    switch (result.reason) {
        case "cooldown":
            return `You can change this again on ${result.availableOn}`;
        case "unchanged":
            return "Already set";
        case "outOfRange":
            return `Choose an hour from ${hourName(0)} to ${hourName(ROLLOVER_MAX_HOUR)}`;
    }
}

function rebaseMessage(result: Exclude<RebaseResult, { ok: true }>): string {
    switch (result.reason) {
        case "noRecentRuns":
            return "No ranked runs in the last 30 days";
        case "notLower":
            return "Your recent best isn't lower than your reference best";
        case "cooldown":
            return `You can rebase again on ${result.availableOn}`;
    }
}

export default function Settings(): JSX.Element {
    const app = useAppState();
    const profile = (): Profile => app.profile();
    const save = (patch: Partial<Profile>): void => app.updateProfile(patch);

    const [dayEnd, setDayEnd] = createSignal(String(profile().rollover.at(-1)?.hour ?? 0));
    const [dayEndMessage, setDayEndMessage] = createSignal<string | null>(null);
    const [rebaseText, setRebaseText] = createSignal<string | null>(null);
    const [barHidden, setBarHidden] = createSignal(statusBarHidden());

    const changeDayEnd = (): void => {
        if (!app.loaded()) {
            return;
        }

        const result = requestRolloverChange(profile().rollover, Number(dayEnd()), app.today());

        if (result.ok) {
            save({ rollover: result.history });
            setDayEndMessage("Saved");
        } else {
            setDayEndMessage(rolloverMessage(result));
        }
    };

    const rebase = (): void => {
        if (!app.loaded()) {
            return;
        }

        const result = rebaseReferenceBest(app.runs(), profile().referenceBest, app.today());

        if (result.ok) {
            save({ referenceBest: result.setting });
            setRebaseText(`Reference best is now ${result.setting.value}`);
        } else {
            setRebaseText(rebaseMessage(result));
        }
    };

    return (
        <Page title="Settings" back={{ href: "/profile", label: "Profile" }}>
            <div class={styles.settings}>
                <section class={styles.section} aria-labelledby="settings-look">
                    <h2 id="settings-look">Appearance</h2>
                    <div class={styles.fields}>
                        <Select<Theme>
                            label="Theme"
                            value={profile().theme}
                            names={THEME_NAMES}
                            options={["system", "dark", "light"]}
                            onChange={(theme) => save({ theme })}
                        />
                        <fieldset class={styles.palettes}>
                            <legend>Palette</legend>
                            <div>
                                <For each={PALETTES}>
                                    {(palette) => (
                                        <input
                                            type="radio"
                                            name="palette"
                                            class={styles.swatch}
                                            data-palette={palette}
                                            aria-label={PALETTE_NAMES[palette]}
                                            checked={profile().palette === palette}
                                            onChange={() => save({ palette })}
                                        />
                                    )}
                                </For>
                            </div>
                        </fieldset>
                        <Show when={isNative()}>
                            <Setting hint="Keeps the clock and battery out of the way. Swipe down from the top to see them.">
                                <Check
                                    label="Hide the phone's status bar"
                                    checked={barHidden()}
                                    onChange={(hidden) => {
                                        setStatusBarHidden(hidden);
                                        setBarHidden(hidden);
                                    }}
                                />
                            </Setting>
                        </Show>
                    </div>
                </section>

                <section class={styles.section} aria-labelledby="settings-keypad">
                    <h2 id="settings-keypad">Keypad</h2>
                    <div class={styles.keypad}>
                        <KeypadPreview profile={profile()} pi={app.pi()} />
                        <div class={styles.fields}>
                            <Setting hint="Classic checks each digit as you type it. Runway lets you type a few digits, fix them, then confirm.">
                                <Select<InputStyle>
                                    label="Input style"
                                    value={profile().inputStyle}
                                    names={INPUT_NAMES}
                                    options={["classic", "runway"]}
                                    onChange={(inputStyle) => save({ inputStyle })}
                                />
                            </Setting>
                            <Setting hint="Phone has 1 2 3 on top, calculator has 7 8 9.">
                                <Select<KeypadKind>
                                    label="Keypad layout"
                                    value={profile().keypad}
                                    names={KEYPAD_NAMES}
                                    options={["phone", "calculator"]}
                                    onChange={(keypad) => save({ keypad })}
                                />
                            </Setting>
                            <Setting hint="Stretched keys fill the width, so thumbs can't miss.">
                                <Select<KeyShape>
                                    label="Key shape"
                                    value={profile().keyShape}
                                    names={SHAPE_NAMES}
                                    options={["square", "wide"]}
                                    onChange={(keyShape) => save({ keyShape })}
                                />
                            </Setting>
                            <Setting hint="Where 0 sits on the bottom row. Stretched fills the row when delete and confirm aren't there.">
                                <Select<ZeroPosition>
                                    label="Zero"
                                    value={profile().zero}
                                    names={ZERO_NAMES}
                                    options={["middle", "left", "right", "wide"]}
                                    onChange={(zero) => save({ zero })}
                                />
                            </Setting>
                            <Setting>
                                <Select<KeypadSize>
                                    label="Keypad size"
                                    value={profile().keypadSize}
                                    names={SIZE_NAMES}
                                    options={["s", "m", "l"]}
                                    onChange={(keypadSize) => save({ keypadSize })}
                                />
                            </Setting>
                            <Show when={profile().keyShape === "square"}>
                                <Setting hint="On wide screens, moves the keypad toward the hand you type with.">
                                    <Select<KeypadHand>
                                        label="Hand offset"
                                        value={profile().keypadHand}
                                        names={HAND_NAMES}
                                        options={["left", "center", "right"]}
                                        onChange={(keypadHand) => save({ keypadHand })}
                                    />
                                </Setting>
                            </Show>
                            <Setting hint="Delete and confirm appear in Sequence, the Daily challenge and the runway style.">
                                <Check
                                    label="Confirm on the left"
                                    checked={profile().swapActions}
                                    onChange={(swapActions) => save({ swapActions })}
                                />
                            </Setting>
                        </div>
                    </div>
                </section>

                <section class={styles.section} aria-labelledby="settings-runs">
                    <h2 id="settings-runs">During runs</h2>
                    <div class={styles.fields}>
                        <Setting hint="How many digits sit together in lists and the reference.">
                            <Select<10 | 20>
                                label="Digit group"
                                value={profile().digitGroup}
                                options={[10, 20]}
                                onChange={(digitGroup) => save({ digitGroup })}
                            />
                        </Setting>
                        <Setting hint="Off keeps the clock hidden until the run ends.">
                            <Check
                                label="Show the timer"
                                checked={profile().timer === "live"}
                                onChange={(live) => save({ timer: live ? "live" : "end" })}
                            />
                        </Setting>
                        <Setting hint="A bar toward your goal in runs that start at digit 1.">
                            <Check
                                label="Show goal progress"
                                checked={profile().showGoalProgress}
                                onChange={(showGoalProgress) => save({ showGoalProgress })}
                            />
                        </Setting>
                    </div>
                </section>

                <section class={styles.section} aria-labelledby="settings-feel">
                    <h2 id="settings-feel">Sound and vibration</h2>
                    <div class={styles.fields}>
                        <Slider
                            label="Volume"
                            value={profile().volume}
                            min={0}
                            max={100}
                            step={10}
                            text={profile().volume === 0 ? "Off" : `${profile().volume}%`}
                            onChange={(volume) => save({ volume })}
                        />
                        <Slider
                            label="Vibration"
                            preview={(level) => {
                                if (level > 0) vibrate(scaleVibration(40, vibrationLevel(level)));
                            }}
                            value={profile().vibration}
                            min={0}
                            max={3}
                            step={1}
                            text={VIBRATION_NAMES[profile().vibration]}
                            onChange={(level) => save({ vibration: vibrationLevel(level) })}
                        />
                    </div>
                </section>

                <section class={styles.section} aria-labelledby="settings-day">
                    <h2 id="settings-day">Day</h2>
                    <LoadStatus />
                    <div class={styles.row}>
                        <Select<string>
                            label="Day ends at"
                            value={dayEnd()}
                            options={DAY_END_HOURS}
                            names={DAY_END_NAMES}
                            onChange={setDayEnd}
                        />
                        <button type="button" disabled={!app.loaded()} onClick={changeDayEnd}>
                            Change day end
                        </button>
                    </div>
                    <Show when={dayEndMessage()}>{(text) => <p class={styles.message}>{text()}</p>}</Show>
                </section>

                <section class={styles.section} aria-labelledby="settings-advanced">
                    <h2 id="settings-advanced">Advanced</h2>
                    <p class={styles.hint}>
                        Your daily target and the Daily challenge come from your best. After a long break, set
                        them from your best of the last 30 days instead.
                    </p>
                    <button type="button" disabled={!app.loaded()} onClick={rebase}>
                        Rebase reference best
                    </button>
                    <Show when={rebaseText()}>{(text) => <p class={styles.message}>{text()}</p>}</Show>
                </section>

                <SourceLinks />
            </div>
        </Page>
    );
}
