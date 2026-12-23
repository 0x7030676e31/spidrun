import {
    meetPlans,
    meetPrefs,
    packPlans,
    packPrefs,
    plansToSend,
    prefsToSend,
    unpackPlans,
    unpackPrefs,
} from "@spidrun/core";

import type { News } from "../account/live";
import type { Saved, SettingName, Store } from "../account/store";

/** How one setting travels between this device and the account. */
interface Setting {
    /** Takes in what the account has. */
    meet(store: Store, value: string): Promise<News>;
    /** What to write there, or null when it is there already. */
    toSend(saved: Saved): string | null;
    /** Notes that the account has it now. */
    sent(store: Store, value: string): Promise<unknown>;
}

export const SETTINGS: Record<SettingName, Setting> = {
    plans: {
        async meet(store, value) {
            return { plans: await store.changePlans((mine) => meetPlans(mine, unpackPlans(value))) };
        },
        toSend({ plans }) {
            const next = plansToSend(plans);

            return next && packPlans(next);
        },
        sent: (store, value) => store.changePlans((mine) => ({ ...mine, known: unpackPlans(value) })),
    },
    prefs: {
        async meet(store, value) {
            return { prefs: await store.changePrefs((mine) => meetPrefs(mine, unpackPrefs(value))) };
        },
        toSend({ prefs }) {
            const next = prefsToSend(prefs);

            return next && packPrefs(next);
        },
        sent: (store, value) => store.changePrefs((mine) => ({ ...mine, known: unpackPrefs(value) })),
    },
};

export const SETTING_NAMES = Object.keys(SETTINGS) as SettingName[];

/** False for one that only a newer app knows. */
export function isSetting(name: string): name is SettingName {
    return name in SETTINGS;
}
