import { createSignal, For, onCleanup, onMount, Show } from "solid-js";

import { PRIVACY_URL, TERMS_URL } from "../../lib/project";
import { PROVIDERS, type Provider, SignInError, type SignInProblem } from "../../sync/identity";
import { GitHubMark, GoogleMark } from "../../ui/brands";
import { Unfold } from "../../ui/Unfold";
import styles from "./SignIn.module.scss";

export const REASONS = {
    title: "Keep your progress",
    text: "Sign in to have it on all your devices, and to get it back if you lose this one.",
};

const MARKS = { google: GoogleMark, github: GitHubMark };

const PROBLEMS: Readonly<Record<Exclude<SignInProblem, "closed">, string>> = {
    away: "There's no connection. Try again in a moment.",
    blocked: "Your browser blocked the window. Allow pop-ups for this site and try again.",
    provider: "You signed in with the other one before. Use that one here too.",
    person: "That's a different account. Sign out first to use it here.",
    failed: "That didn't work. Try again.",
};

export function problemOf(error: unknown): string | null {
    const problem = error instanceof SignInError ? error.problem : "failed";

    return problem === "closed" ? null : PROBLEMS[problem];
}

interface SignInProps {
    /** Only this one, for signing in again. */
    only?: Provider;
    onPrepare: () => void;
    onSignIn: (provider: Provider) => Promise<void>;
}

/** The ways to sign in, and what went wrong if it did. */
export function SignIn(props: SignInProps) {
    const [asking, setAsking] = createSignal<Provider | null>(null);
    const [problem, setProblem] = createSignal<string | null>(null);
    const ways = () => (Object.keys(PROVIDERS) as Provider[]).filter((way) => (props.only ?? way) === way);
    let latest = 0;

    const signIn = async (provider: Provider): Promise<void> => {
        const mine = ++latest;
        setProblem(null);
        setAsking(provider);

        try {
            await props.onSignIn(provider);
        } catch (error) {
            // Pressed again meanwhile, which closed the first window.
            if (mine === latest) {
                setProblem(problemOf(error));
                setAsking(null);
            }
        }
    };

    onMount(() => props.onPrepare());
    onCleanup(() => {
        latest++;
    });

    return (
        <div class={styles.ways}>
            <For each={ways()}>
                {(way) => (
                    <button
                        type="button"
                        data-asking={asking() === way || undefined}
                        onClick={() => void signIn(way)}
                    >
                        {MARKS[way]()}
                        <span>
                            {asking() === way
                                ? `Waiting for ${PROVIDERS[way]}`
                                : `Continue with ${PROVIDERS[way]}`}
                        </span>
                    </button>
                )}
            </For>
            <Unfold when={problem()}>{(words) => <p role="alert">{words()}</p>}</Unfold>
            <Show when={props.only === undefined}>
                <p class={styles.note}>
                    You stay signed in here until you sign out. See the{" "}
                    <a href={TERMS_URL} target="_blank" rel="noreferrer">
                        terms
                    </a>{" "}
                    and{" "}
                    <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
                        privacy page
                    </a>
                    .
                </p>
            </Show>
        </div>
    );
}
