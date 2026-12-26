import { Show } from "solid-js";

import { linger } from "../lib/linger";
import { isNative } from "../lib/platform";
import { getUpdate, type Update } from "../lib/updates";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";

interface UpdateSheetProps {
    /** Null while there is none to tell about. */
    update: Update | null;
    onClose: () => void;
}

/** Offers a newer version, or says that this one is too old. */
export function UpdateSheet(props: UpdateSheetProps) {
    const held = linger(() => props.update, 170);
    const isRequired = () => held.shown()?.isRequired;

    const get = (): void => {
        getUpdate();
        props.onClose();
    };

    return (
        <Sheet
            open={props.update !== null}
            title={isRequired() ? "Update required" : `Spidrun ${held.shown()?.version} is out`}
            onClose={props.onClose}
        >
            <p>
                <Show when={isRequired()}>This version is too old to work properly. </Show>
                Updating keeps your progress.
            </p>
            <Button kind="main" onClick={get}>
                {isNative() ? "Download the update" : "Update"}
            </Button>
            <Button kind="quiet" onClick={() => props.onClose()}>
                Not now
            </Button>
        </Sheet>
    );
}
