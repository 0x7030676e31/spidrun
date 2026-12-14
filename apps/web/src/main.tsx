import { render } from "solid-js/web";

import { App } from "./App";
import { startNativeShell } from "./lib/nativeShell";
import { isNative } from "./lib/platform";
import { afterWelcome } from "./lib/welcome";
import { AppStateProvider } from "./state/AppState";
import "./styles/global.scss";
import "../site/_content.scss";

const root = document.getElementById("root");

if (!root) {
    throw new Error("Missing #root element");
}

afterWelcome(() =>
    render(
        () => (
            <AppStateProvider>
                <App />
            </AppStateProvider>
        ),
        root,
    ),
);

if (isNative()) {
    startNativeShell();
}
