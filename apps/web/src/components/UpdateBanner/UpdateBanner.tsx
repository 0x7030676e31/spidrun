import { createSignal, type JSX, onMount, Show } from "solid-js";

import { readString, writeString } from "../../lib/storage";
import { isNewer } from "../../lib/updates";
import Banner from "../Banner/Banner";

/** The version last dismissed, so a banner comes back only for a later one. */
const DISMISSED_KEY = "spidrun:updateDismissed";

interface UpdateBannerProps {
    current: string;
    latest(): Promise<string | null>;
}

/** Offers the new APK when the site has a newer version than this app. */
export default function UpdateBanner(p: UpdateBannerProps): JSX.Element {
    const [offer, setOffer] = createSignal<string | null>(null);

    onMount(async () => {
        const latest = await p.latest();

        if (latest !== null && isNewer(latest, p.current) && readString(DISMISSED_KEY) !== latest) {
            setOffer(latest);
        }
    });

    const dismiss = (version: string): void => {
        writeString(DISMISSED_KEY, version);
        setOffer(null);
    };

    return (
        <Show when={offer()}>
            {(version) => (
                <Banner text={`spidrun ${version()} is out`} onDismiss={() => dismiss(version())} />
            )}
        </Show>
    );
}
