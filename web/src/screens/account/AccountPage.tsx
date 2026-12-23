import { createSignal, Match, Show, Switch } from "solid-js";

import { sessions, syncWords } from "../../lib/syncWords";
import { type Person, PROVIDERS, type Provider } from "../../sync/identity";
import type { SyncState } from "../../sync/sync";
import { BackBar } from "../../ui/BackBar";
import { Button } from "../../ui/Button";
import { AlertIcon, TickIcon, WaitIcon } from "../../ui/icons";
import { Rho } from "../../ui/Rho";
import { Sheet } from "../../ui/Sheet";
import { Unfold } from "../../ui/Unfold";
import styles from "./AccountPage.module.scss";
import { problemOf, REASONS, SignIn } from "./SignIn";

export interface AccountPageProps {
    /** Null for a guest. */
    person: Person | null;
    state: SyncState;
    unsent: number;
    onPrepare: () => void;
    onSignIn: (provider: Provider) => Promise<void>;
    onSignOut: () => Promise<void>;
    onErase: () => Promise<void>;
    onTryAgain: () => void;
    /** Missing where files can't be saved. */
    onDownload?: () => void;
    onBack: () => void;
}

/** Signing in, or everything about the account once that is done. */
export function AccountPage(props: AccountPageProps) {
    return (
        <main class={styles.page}>
            <BackBar title="Account" onBack={props.onBack} />
            <div>
                <Show
                    when={props.person}
                    fallback={
                        <>
                            <div class={styles.hello}>
                                <Rho mood="happy" />
                                <div>
                                    <h2>{REASONS.title}</h2>
                                    <p>{REASONS.text}</p>
                                </div>
                            </div>
                            <SignIn onPrepare={props.onPrepare} onSignIn={props.onSignIn} />
                        </>
                    }
                >
                    {(person) => <Member {...props} person={person()} />}
                </Show>
            </div>
        </main>
    );
}

function Member(props: AccountPageProps & { person: Person }) {
    const [asking, setAsking] = createSignal<"leave" | "erase" | null>(null);
    const words = () => syncWords(props.state, props.unsent);
    const provider = () => PROVIDERS[props.person.provider];
    const close = () => setAsking(null);

    return (
        <>
            <div class={styles.hello}>
                <Rho mood="happy" />
                <div>
                    <h2>{props.person.name ?? "Signed in"}</h2>
                    <p>
                        {props.person.name
                            ? `Signed in with ${provider()}`
                            : `With your ${provider()} account`}
                    </p>
                </div>
            </div>
            <section class={styles.state} data-trouble={words().trouble ?? undefined} aria-live="polite">
                <Switch fallback={<TickIcon />}>
                    <Match when={words().trouble === "wait"}>
                        <WaitIcon />
                    </Match>
                    <Match when={words().trouble === "fail"}>
                        <AlertIcon />
                    </Match>
                </Switch>
                <div>
                    <h2>{words().title}</h2>
                    <p>{words().text}</p>
                </div>
            </section>
            <Unfold when={props.state === "locked" || null}>
                {() => (
                    <SignIn
                        only={props.person.provider}
                        onPrepare={props.onPrepare}
                        onSignIn={props.onSignIn}
                    />
                )}
            </Unfold>
            <Unfold when={(words().trouble !== null && props.state !== "locked") || null}>
                {() => (
                    <button type="button" class={styles.again} onClick={() => props.onTryAgain()}>
                        Try now
                    </button>
                )}
            </Unfold>
            <div class={styles.rows}>
                <Show when={props.onDownload}>
                    {(download) => (
                        <button type="button" onClick={() => download()()}>
                            Download your data
                        </button>
                    )}
                </Show>
                <button type="button" onClick={() => setAsking("leave")}>
                    Sign out
                </button>
                <button type="button" data-grave onClick={() => setAsking("erase")}>
                    Delete account
                </button>
            </div>
            <LeaveSheet open={asking() === "leave"} {...props} onClose={close} />
            <EraseSheet open={asking() === "erase"} {...props} onClose={close} />
        </>
    );
}

interface AskProps extends AccountPageProps {
    open: boolean;
    onClose: () => void;
}

function LeaveSheet(props: AskProps) {
    const lost = () => props.unsent > 0;

    return (
        <Sheet open={props.open} title="Sign out?" onClose={props.onClose}>
            <p>
                {lost()
                    ? `${sessions(props.unsent)} ${props.unsent === 1 ? "isn't" : "aren't"} in your account yet. Signing out now loses ${props.unsent === 1 ? "it" : "them"}.`
                    : "Your progress stays in your account. This device forgets it."}
            </p>
            <Show
                when={lost()}
                fallback={
                    <>
                        <Button kind="main" onClick={() => void props.onSignOut()}>
                            Sign out
                        </Button>
                        <Button kind="quiet" onClick={() => props.onClose()}>
                            Cancel
                        </Button>
                    </>
                }
            >
                <Button kind="main" onClick={() => props.onClose()}>
                    Stay signed in
                </Button>
                <Button kind="quiet" data-grave onClick={() => void props.onSignOut()}>
                    {props.unsent === 1 ? "Sign out and lose it" : "Sign out and lose them"}
                </Button>
            </Show>
        </Sheet>
    );
}

function EraseSheet(props: AskProps & { person: Person }) {
    const [busy, setBusy] = createSignal(false);
    const [problem, setProblem] = createSignal<string | null>(null);

    const erase = async (): Promise<void> => {
        setBusy(true);
        setProblem(null);

        try {
            await props.onErase();
        } catch (error) {
            setProblem(problemOf(error));
            setBusy(false);
        }
    };

    return (
        <Sheet open={props.open} title="Delete your account?" onClose={props.onClose}>
            <p>
                All your progress goes, on every device. This can't be undone.{" "}
                {PROVIDERS[props.person.provider]} asks who you are first.
            </p>
            <Unfold when={problem()}>
                {(text) => (
                    <p class={styles.problem} role="alert">
                        {text()}
                    </p>
                )}
            </Unfold>
            <Button kind="main" onClick={() => props.onClose()}>
                Keep it
            </Button>
            <Button kind="quiet" data-grave disabled={busy()} onClick={() => void erase()}>
                {busy() ? "Deleting" : "Delete everything"}
            </Button>
        </Sheet>
    );
}
