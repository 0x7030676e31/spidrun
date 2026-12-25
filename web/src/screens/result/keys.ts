import { finishEntrances } from "../../lib/motion";
import { onPageKey } from "../../ui/onKey";

/** Enter, Space and Escape hurry a page until its buttons can be pressed. From then on Escape closes it. */
export function onResultKeys(
    ready: () => boolean,
    hurry: () => void,
    close: () => void,
    blocked: () => boolean = () => false,
): void {
    onPageKey((event) => {
        if (blocked() || !["Enter", " ", "Escape"].includes(event.key)) {
            return;
        }

        if (!ready()) {
            event.preventDefault();
            hurry();
            finishEntrances();
        } else if (event.key === "Escape") {
            event.preventDefault();
            close();
        }
    });
}
