import { useNavigate } from "@solidjs/router";
import { createSignal, type JSX, Show } from "solid-js";

import Page from "../components/Page/Page";
import { type Provider, signInAsGuest, signInWithProvider } from "../lib/auth";
import type { FirebaseHandles } from "../lib/firebase";
import { signInNative } from "../lib/nativeAuth";
import { isNative } from "../lib/platform";
import { useAppState } from "../state/AppState";
import styles from "./SignIn.module.scss";

export default function SignIn(): JSX.Element {
    const app = useAppState();
    const navigate = useNavigate();
    const [busy, setBusy] = createSignal(false);
    const [error, setError] = createSignal<string | null>(null);

    const attempt = async (action: (h: FirebaseHandles) => Promise<unknown>): Promise<void> => {
        const h = app.handles;

        if (h === null || busy()) {
            return;
        }

        setBusy(true);
        setError(null);

        try {
            await action(h);
            navigate("/");
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Sign-in failed");
        } finally {
            setBusy(false);
        }
    };

    const provider = (name: Provider) => () =>
        attempt((h) => (isNative() ? signInNative(h, name) : signInWithProvider(h, name)));
    const disabled = (): boolean => app.handles === null || busy();

    return (
        <Page title="Sign in">
            <div class={styles.signin}>
                <button type="button" disabled={disabled()} onClick={provider("google")}>
                    Continue with Google
                </button>
                <button type="button" disabled={disabled()} onClick={provider("github")}>
                    Continue with GitHub
                </button>
                <button type="button" disabled={disabled()} onClick={() => attempt(signInAsGuest)}>
                    Continue as guest
                </button>
                <Show when={error()}>
                    {(message) => (
                        <p class={styles.error} role="alert">
                            {message()}
                        </p>
                    )}
                </Show>
            </div>
        </Page>
    );
}
