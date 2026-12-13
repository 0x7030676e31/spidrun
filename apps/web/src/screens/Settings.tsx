import {
    HINT_DELAY_MAX_SEC,
    IDLE_TIMEOUT_MAX_MS,
    IDLE_TIMEOUT_MIN_MS,
    type InputStyle,
    type KeypadHand,
    type KeypadKind,
    type KeypadSize,
    normalizeFrontier,
    normalizeHintDelaySec,
    normalizeIdleTimeoutMs,
    PALETTES,
    type Palette,
    type Profile,
    type RebaseResult,
    ROLLOVER_MAX_HOUR,
    type RolloverResult,
    rebaseReferenceBest,
    requestRolloverChange,
    type ScrambleMode,
    type Theme,
    type TimerMode,
} from "@spidrun/core";
import { createSignal, For, type JSX, Show } from "solid-js";

import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page from "../components/Page/Page";
import Select from "../components/Select/Select";
import SourceLinks from "../components/SourceLinks/SourceLinks";
import { saveOptional } from "../lib/optionalNumber";
import { useAppState } from "../state/AppState";
import styles from "./Settings.module.scss";

const MS_PER_MINUTE = 60_000;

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
const INPUT_NAMES: Record<InputStyle, string> = { classic: "Classic", runway: "Runway" };
const TIMER_NAMES: Record<TimerMode, string> = { live: "Live", end: "At the end" };
const SCRAMBLE_NAMES: Record<ScrambleMode, string> = {
    off: "Off",
    perRun: "Once per run",
    perDigit: "After every digit",
};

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

    const [hintMessage, setHintMessage] = createSignal<string | null>(null);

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
                <section class={styles.section}>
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
                    <Select<KeypadKind>
                        label="Keypad layout"
                        value={profile().keypad}
                        names={KEYPAD_NAMES}
                        options={["phone", "calculator"]}
                        onChange={(keypad) => save({ keypad })}
                    />
                    <Select<KeypadSize>
                        label="Keypad size"
                        value={profile().keypadSize}
                        names={SIZE_NAMES}
                        options={["s", "m", "l"]}
                        onChange={(keypadSize) => save({ keypadSize })}
                    />
                    <Select<KeypadHand>
                        label="Hand offset"
                        value={profile().keypadHand}
                        names={HAND_NAMES}
                        options={["left", "center", "right"]}
                        onChange={(keypadHand) => save({ keypadHand })}
                    />
                    <Select<InputStyle>
                        label="Input style"
                        value={profile().inputStyle}
                        names={INPUT_NAMES}
                        options={["classic", "runway"]}
                        onChange={(inputStyle) => save({ inputStyle })}
                    />
                    <Select<TimerMode>
                        label="Timer"
                        value={profile().timer}
                        names={TIMER_NAMES}
                        options={["live", "end"]}
                        onChange={(timer) => save({ timer })}
                    />
                    <Select<10 | 20>
                        label="Digit group"
                        value={profile().digitGroup}
                        options={[10, 20]}
                        onChange={(digitGroup) => save({ digitGroup })}
                    />
                    <Select<ScrambleMode>
                        label="Scramble"
                        value={profile().scramble}
                        names={SCRAMBLE_NAMES}
                        options={["off", "perRun", "perDigit"]}
                        onChange={(scramble) => save({ scramble })}
                    />
                    <Check label="Sound" checked={profile().sound} onChange={(sound) => save({ sound })} />
                    <Check
                        label="Show goal progress"
                        checked={profile().showGoalProgress}
                        onChange={(showGoalProgress) => save({ showGoalProgress })}
                    />
                    <Check
                        label="Haptics"
                        checked={profile().haptics}
                        onChange={(haptics) => save({ haptics })}
                    />
                </section>

                <section class={styles.section}>
                    <label>
                        Idle timeout (minutes)
                        <input
                            type="number"
                            min={IDLE_TIMEOUT_MIN_MS / MS_PER_MINUTE}
                            max={IDLE_TIMEOUT_MAX_MS / MS_PER_MINUTE}
                            value={profile().idleTimeoutMs / MS_PER_MINUTE}
                            onChange={(event) =>
                                save({
                                    idleTimeoutMs: normalizeIdleTimeoutMs(
                                        Number(event.currentTarget.value) * MS_PER_MINUTE,
                                    ),
                                })
                            }
                        />
                    </label>
                    <label>
                        {`Hint delay (seconds, 1 to ${HINT_DELAY_MAX_SEC}, blank for none)`}
                        <input
                            type="number"
                            value={profile().hintDelaySec ?? ""}
                            onChange={(event) =>
                                saveOptional(
                                    event.currentTarget,
                                    normalizeHintDelaySec,
                                    (hintDelaySec) => save({ hintDelaySec }),
                                    `Hint delay must be 1 to ${HINT_DELAY_MAX_SEC} seconds`,
                                    setHintMessage,
                                    profile().hintDelaySec,
                                )
                            }
                        />
                    </label>
                    <Show when={hintMessage()}>{(text) => <p class={styles.message}>{text()}</p>}</Show>
                    <label>
                        Frontier chunk
                        <input
                            type="number"
                            min={1}
                            value={profile().frontier}
                            onChange={(event) =>
                                save({ frontier: normalizeFrontier(Number(event.currentTarget.value)) })
                            }
                        />
                    </label>
                </section>

                <section class={styles.section}>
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

                <section class={styles.section}>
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
