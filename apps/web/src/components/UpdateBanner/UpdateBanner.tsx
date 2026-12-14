import { createSignal, type JSX, onCleanup, onMount, Show } from "solid-js";

import { readString, writeString } from "../../lib/storage";
import { isNewer } from "../../lib/updates";
import Banner from "../Banner/Banner";

/** The version last dismissed, so a banner comes back only for a later one. */
const DISMISSED_KEY = "spidrun:updateDismissed";

interface UpdateBannerProps {
    current: string;
    /** With `fresh`, asks the site again instead of reusing this launch's answer. */
    latest(fresh?: boolean): Promise<string | null>;
    /** Calls the listener whenever the app returns to the foreground; returns a way to stop. */
    onResume?(listener: () => void): () => void;
}

/** Offers the new APK when the site has a newer version than this app. */
export default function UpdateBanner(p: UpdateBannerProps): JSX.Element {
    const [offer, setOffer] = createSignal<string | null>(null);

    const check = async (fresh: boolean): Promise<void> => {
        const latest = await p.latest(fresh);

        if (latest !== null && isNewer(latest, p.current) && readString(DISMISSED_KEY) !== latest) {
            setOffer(latest);
        }
    };

    onMount(() => {
        void check(false);

        if (p.onResume) {
            onCleanup(p.onResume(() => void check(true)));
        }
    });

    const dismiss = (version: string): void => {
        writeString(DISMISSED_KEY, version);
        setOffer(null);
    };

    return (
        <Show when={offer()}>
            {(version) => (
                <Banner text={`Spidrun ${version()} is out`} onDismiss={() => dismiss(version())} />
            )}
        </Show>
    );
}
