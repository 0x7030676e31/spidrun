import { useNavigate } from "@solidjs/router";
import {
    HINT_DELAY_MAX_SEC,
    IDLE_TIMEOUT_MAX_MS,
    IDLE_TIMEOUT_MIN_MS,
    type InputStyle,
    type KeypadHand,
    type KeypadKind,
    type KeypadSize,
    normalizeFrontier,
    normalizeGoal,
    normalizeHintDelaySec,
    normalizeIdleTimeoutMs,
    type Profile,
    type RebaseResult,
    ROLLOVER_MAX_HOUR,
    type RolloverResult,
    rebaseReferenceBest,
    requestRolloverChange,
    type ScrambleMode,
    type TimerMode,
} from "@spidrun/core";
import { createSignal, For, type JSX, Show } from "solid-js";

import LoadStatus from "../components/LoadStatus/LoadStatus";
import Page from "../components/Page/Page";
import { signOutUser } from "../lib/auth";
import { useAppState } from "../state/AppState";
import styles from "./Settings.module.scss";

const MS_PER_MINUTE = 60_000;

interface SelectProps<T extends string | number> {
    label: string;
    value: T;
    options: readonly T[];
    /** Readable text for each stored value; the value itself when absent. */
    names?: Partial<Record<T, string>>;
    onChange(value: T): void;
}

function Select<T extends string | number>(p: SelectProps<T>): JSX.Element {
    return (
        <label>
            {p.label}
            <select
                value={String(p.value)}
                onChange={(event) => {
                    const picked = p.options.find((o) => String(o) === event.currentTarget.value);

                    if (picked !== undefined) {
                        p.onChange(picked);
                    }
                }}
            >
                <For each={p.options}>
                    {(option) => (
                        <option value={String(option)} selected={option === p.value}>
                            {p.names?.[option] ?? String(option)}
                        </option>
                    )}
                </For>
            </select>
        </label>
    );
}

interface CheckProps {
    label: string;
    checked: boolean;
    hint?: string;
    onChange(value: boolean): void;
}

function Check(p: CheckProps): JSX.Element {
    return (
        <div class={styles.checkField}>
            <label class={styles.check}>
                <input
                    type="checkbox"
                    checked={p.checked}
                    onChange={(event) => p.onChange(event.currentTarget.checked)}
                />
                {p.label}
            </label>
            <Show when={p.hint}>{(hint) => <p class={styles.hint}>{hint()}</p>}</Show>
        </div>
    );
}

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

function rolloverMessage(result: Exclude<RolloverResult, { ok: true }>): string {
    switch (result.reason) {
        case "cooldown":
            return `You can change this again on ${result.availableOn}`;
        case "unchanged":
            return "Already set";
        case "outOfRange":
            return `Choose an hour from 0 to ${ROLLOVER_MAX_HOUR}`;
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
    const navigate = useNavigate();
    const profile = (): Profile => app.profile();
    const save = (patch: Partial<Profile>): void => app.updateProfile(patch);

    const [dayEnd, setDayEnd] = createSignal(String(profile().rollover.at(-1)?.hour ?? 0));
    const [dayEndMessage, setDayEndMessage] = createSignal<string | null>(null);
    const [rebaseText, setRebaseText] = createSignal<string | null>(null);
    const [signOutError, setSignOutError] = createSignal<string | null>(null);

    const [hintMessage, setHintMessage] = createSignal<string | null>(null);
    const [goalMessage, setGoalMessage] = createSignal<string | null>(null);

    /** A blank entry clears the setting; an entry core rejects keeps the stored value and says why. */
    const saveOptional = (
        input: HTMLInputElement,
        normalize: (value: number) => number | null,
        commit: (value: number | null) => void,
        invalid: string,
        setMessage: (text: string | null) => void,
        stored: number | null,
    ): void => {
        // A number input reports "" for text like "1e" or "-", which isn't the same as blank.
        if (input.value.trim() === "" && !input.validity.badInput) {
            setMessage(null);
            commit(null);

            return;
        }

        const value = input.validity.badInput ? null : normalize(Number(input.value));

        if (value === null) {
            input.value = stored === null ? "" : String(stored);
            setMessage(invalid);

            return;
        }

        setMessage(null);
        commit(value);
    };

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

    const signOut = async (): Promise<void> => {
        const h = app.handles;

        if (h === null) {
            return;
        }

        try {
            await signOutUser(h);
            navigate("/signin");
        } catch (cause) {
            setSignOutError(cause instanceof Error ? cause.message : "Sign-out failed");
        }
    };

    return (
        <Page title="Settings">
            <div class={styles.settings}>
                <section class={styles.section}>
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
                    <Check
                        label="Wide Backspace and Enter keys"
                        hint="Applies where Backspace and Enter keys are shown: runway input and practice"
                        checked={profile().keypadWideKeys}
                        onChange={(keypadWideKeys) => save({ keypadWideKeys })}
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
                        Goal (digits, blank for none)
                        <input
                            type="number"
                            value={profile().goal ?? ""}
                            onChange={(event) =>
                                saveOptional(
                                    event.currentTarget,
                                    normalizeGoal,
                                    (goal) => save({ goal }),
                                    "Goal must be a positive number",
                                    setGoalMessage,
                                    profile().goal,
                                )
                            }
                        />
                    </label>
                    <Show when={goalMessage()}>{(text) => <p class={styles.message}>{text()}</p>}</Show>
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
                            options={Array.from({ length: ROLLOVER_MAX_HOUR + 1 }, (_, h) => String(h))}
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

                <section class={styles.section}>
                    <Show
                        when={app.user()?.isAnonymous !== true}
                        fallback={<a href="/signin">Sign in to keep your runs</a>}
                    >
                        <button type="button" disabled={app.handles === null} onClick={signOut}>
                            Sign out
                        </button>
                    </Show>
                    <Show when={signOutError()}>{(text) => <p class={styles.message}>{text()}</p>}</Show>
                </section>
            </div>
        </Page>
    );
}
