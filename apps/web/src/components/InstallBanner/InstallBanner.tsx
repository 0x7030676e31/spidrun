import { createSignal, type JSX, Show } from "solid-js";

import { readString, writeString } from "../../lib/storage";
import Banner from "../Banner/Banner";

const DISMISSED_KEY = "spidrun:installDismissed";

/** Points Android phone browsers at the app, until dismissed. */
export default function InstallBanner(): JSX.Element {
    const [open, setOpen] = createSignal(readString(DISMISSED_KEY) === null);

    const dismiss = (): void => {
        writeString(DISMISSED_KEY, "1");
        setOpen(false);
    };

    return (
        <Show when={open()}>
            <Banner text="Get spidrun for Android" onDismiss={dismiss} />
        </Show>
    );
}
