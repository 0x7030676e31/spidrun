import type { Run } from "@spidrun/core";
import { createSignal } from "solid-js";

import { clockTime } from "../../lib/format";
import { heatOf } from "../../lib/heat";
import { outside } from "../../outside/plugin";
import {
    canRemind,
    mayRemind,
    remindAt,
    remindsDaily,
    remindsStreak,
    setRemindAt,
    setRemindersMet,
    setRemindsDaily,
    setRemindsStreak,
} from "../../outside/reminders";
import { Button } from "../../ui/Button";
import { BellIcon, FlameIcon } from "../../ui/icons";
import { Switch } from "../../ui/Switch";
import { Tile } from "../../ui/Tile";
import { Unfold } from "../../ui/Unfold";
import styles from "./Reminders.module.scss";
import rows from "./Rows.module.scss";

/** When the phone reminds the player. Turning one on is what makes Android ask. */
export function Reminders(props: { runs: readonly Run[] }) {
    const [isRefused, setRefused] = createSignal(false);
    const isOn = (wants: boolean): boolean => wants && canRemind() === "yes";

    const turn = async (set: (on: boolean) => void, on: boolean): Promise<void> => {
        setRemindersMet(true);

        if (!on) {
            set(false);
            return;
        }

        const may = await mayRemind();
        setRefused(!may);
        set(may);
    };

    return (
        <>
            <div class={rows.rows}>
                <div>
                    <Switch
                        inRows
                        tile={
                            <Tile color="#1cb0f6">
                                <BellIcon />
                            </Tile>
                        }
                        name="Every day"
                        text="Unless you have already played"
                        on={isOn(remindsDaily())}
                        onChange={(on) => void turn(setRemindsDaily, on)}
                    />
                    <Unfold when={isOn(remindsDaily()) || null}>
                        {() => (
                            <label class={styles.time}>
                                <b>Time</b>
                                <span aria-hidden="true">{clockTime(remindAt(props.runs))}</span>
                                <input
                                    type="time"
                                    aria-label="Time"
                                    value={remindAt(props.runs)}
                                    onChange={({ currentTarget }) =>
                                        currentTarget.value && setRemindAt(currentTarget.value)
                                    }
                                />
                            </label>
                        )}
                    </Unfold>
                </div>
                <Switch
                    inRows
                    tile={
                        <Tile color="#ff8a1f">
                            <FlameIcon lit={heatOf(1).icon} />
                        </Tile>
                    }
                    name="Before a streak ends"
                    text={`At ${clockTime("22:00")}, if the day isn't done`}
                    on={isOn(remindsStreak())}
                    onChange={(on) => void turn(setRemindsStreak, on)}
                />
            </div>
            <Unfold when={(isRefused() && canRemind() === "no") || null}>
                {() => (
                    <div class={styles.refused}>
                        <p>Android doesn't let Spidrun send notifications.</p>
                        <Button kind="second" onClick={() => void outside()?.openReminderSettings()}>
                            Open Android's settings
                        </Button>
                    </div>
                )}
            </Unfold>
        </>
    );
}
