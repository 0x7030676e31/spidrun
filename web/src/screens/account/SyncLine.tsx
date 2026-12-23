import type { SyncWords } from "../../lib/syncWords";
import { AlertIcon, NextIcon, WaitIcon } from "../../ui/icons";
import { Unfold } from "../../ui/Unfold";
import styles from "./SyncLine.module.scss";

/** One line under the top bar while the account doesn't have everything. It leads to the account page. */
export function SyncLine(props: { words: SyncWords | null; onOpen: () => void }) {
    return (
        <Unfold when={props.words}>
            {(words) => (
                <button
                    type="button"
                    class={styles.line}
                    data-trouble={words().trouble ?? undefined}
                    onClick={() => props.onOpen()}
                >
                    {words().trouble === "fail" ? <AlertIcon /> : <WaitIcon />}
                    <span>{words().title}</span>
                    <NextIcon />
                </button>
            )}
        </Unfold>
    );
}
