import { type Challenge, LONGEST_NAME } from "@spidrun/core";
import { createSignal, onCleanup } from "solid-js";

import { rememberName } from "../../lib/dare";
import { count } from "../../lib/format";
import { linkTo } from "../../lib/links";
import { hasShareMenu, type Shared, shareLink } from "../../lib/share";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import styles from "./SendSheet.module.scss";

const SAID_FOR = 2400;

interface SendSheetProps {
    /** How far the player got. */
    run: Pick<Challenge, "digits" | "mode">;
    onClose: () => void;
}

/** Dares a friend to beat a run. Everything they need is in the link, so nothing is stored. */
export function SendSheet(props: SendSheetProps & { open: boolean }) {
    return (
        <Sheet open={props.open} title="Challenge a friend" cross onClose={props.onClose}>
            <Send {...props} />
        </Sheet>
    );
}

function Send(props: SendSheetProps) {
    const [name, setName] = rememberName();
    const [typed, setTyped] = createSignal(name());
    const [said, setSaid] = createSignal<Shared | null>(null);
    let timer: ReturnType<typeof setTimeout>;
    const digits = () => `${count(props.run.digits)} ${props.run.digits === 1 ? "digit" : "digits"}`;
    const hard = () => (props.run.mode === "mercy" ? " in No Mercy" : "");

    const send = async (): Promise<void> => {
        setName(typed());
        const answer = await shareLink(
            `I typed ${digits()} of pi from memory${hard()}. Can you beat it?`,
            linkTo({ ...props.run, by: name() }),
        );

        if (answer === "sent") {
            props.onClose();
        } else if (answer !== "closed") {
            setSaid(answer);
            clearTimeout(timer);
            timer = setTimeout(() => setSaid(null), SAID_FOR);
        }
    };

    onCleanup(() => clearTimeout(timer));

    const label = () => {
        switch (said()) {
            case "copied":
                return "Copied";
            case "failed":
                return "That didn't work. Try again?";
            default:
                return hasShareMenu() ? "Send the link" : "Copy the link";
        }
    };

    return (
        <form
            class={styles.send}
            onSubmit={(event) => {
                event.preventDefault();
                void send();
            }}
        >
            <p>
                The link asks them to beat your {digits()}
                {hard()}.
            </p>
            <label>
                <span>
                    Your name <small>(optional)</small>
                </span>
                <input
                    type="text"
                    value={typed()}
                    maxLength={LONGEST_NAME}
                    autocomplete="nickname"
                    autocapitalize="words"
                    spellcheck={false}
                    enterkeyhint="send"
                    onInput={(event) => setTyped(event.currentTarget.value)}
                />
            </label>
            <Button kind="main" type="submit">
                {label()}
            </Button>
            {/* Outside the button, which would lose its name to it. */}
            <span class={styles.said} role="status">
                {said() ? label() : ""}
            </span>
        </form>
    );
}
