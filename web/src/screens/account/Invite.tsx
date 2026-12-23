import { onMount } from "solid-js";

import { comeIn, isCalm } from "../../lib/motion";
import type { Provider } from "../../sync/identity";
import { Button } from "../../ui/Button";
import { onKey } from "../../ui/onKey";
import { Rho } from "../../ui/Rho";
import { Sheet } from "../../ui/Sheet";
import styles from "./Invite.module.scss";
import { REASONS, SignIn } from "./SignIn";

interface InviteProps {
    onPrepare: () => void;
    onSignIn: (provider: Provider) => Promise<void>;
    onLater: () => void;
}

/** Asked once, after the first session: to sign in, or not now. */
export function InvitePage(props: InviteProps) {
    let rho!: HTMLDivElement;
    let words!: HTMLDivElement;
    let foot!: HTMLDivElement;

    onMount(() => {
        if (!isCalm()) {
            rho.animate(
                [
                    { opacity: 0, transform: "translateY(36px) scale(0.78)" },
                    { opacity: 1, transform: "translateY(-8px) scale(1.03)", offset: 0.55 },
                    { transform: "scale(1.02, 0.97)", offset: 0.78 },
                    { transform: "none" },
                ],
                { duration: 640, fill: "backwards", easing: "ease-out" },
            );
        }

        comeIn(words, 260);
        comeIn(foot, 420, "translateY(18px)");
    });

    onKey((event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            props.onLater();
        }
    });

    return (
        <main class={styles.page}>
            <div class={styles.middle}>
                <div ref={rho} class={styles.rho}>
                    <Rho mood="happy" />
                </div>
                <div ref={words}>
                    <h1>{REASONS.title}</h1>
                    <p>{REASONS.text}</p>
                </div>
            </div>
            <div ref={foot} class={styles.foot}>
                <SignIn onPrepare={props.onPrepare} onSignIn={props.onSignIn} />
                <Button kind="quiet" onClick={() => props.onLater()}>
                    Not now
                </Button>
            </div>
        </main>
    );
}

export function InviteSheet(props: InviteProps & { open: boolean }) {
    return (
        <Sheet open={props.open} title={REASONS.title} onClose={props.onLater}>
            <p>{REASONS.text}</p>
            <SignIn onPrepare={props.onPrepare} onSignIn={props.onSignIn} />
            <Button kind="quiet" onClick={() => props.onLater()}>
                Not now
            </Button>
        </Sheet>
    );
}

/** A quiet card between the others, that opens the account page or goes for good. */
export function InviteCard(props: { onOpen: () => void; onLater: () => void }) {
    return (
        <section class={styles.card}>
            <h2>{REASONS.title}</h2>
            <p>{REASONS.text}</p>
            <div>
                <button type="button" onClick={() => props.onOpen()}>
                    Sign in
                </button>
                <button type="button" onClick={() => props.onLater()}>
                    Not now
                </button>
            </div>
        </section>
    );
}
