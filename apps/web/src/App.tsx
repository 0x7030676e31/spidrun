import { Route, Router, useNavigate } from "@solidjs/router";
import { type JSX, onCleanup, type ParentComponent, type ParentProps } from "solid-js";

import Shell from "./components/Shell/Shell";
import { createProfileFeedback, type Feedback } from "./lib/feedback";
import { isNative } from "./lib/platform";
import { installViewTransitions } from "./lib/transitions";
import { UiFeedbackContext } from "./lib/uiFeedback";
import { followWidgetRoutes } from "./lib/widgets";
import Challenge from "./screens/Challenge";
import Chest from "./screens/Chest";
import ChunkDetail from "./screens/ChunkDetail";
import ChunkMap from "./screens/ChunkMap";
import Home from "./screens/Home";
import Practice from "./screens/Practice";
import Profile from "./screens/Profile";
import Ranked from "./screens/Ranked";
import Reference from "./screens/Reference";
import Review from "./screens/Review";
import Sequence from "./screens/Sequence";
import Settings from "./screens/Settings";
import SignIn from "./screens/SignIn";
import Stats from "./screens/Stats";
import Train from "./screens/Train";
import { useAppState } from "./state/AppState";
import type { Clock } from "./state/runController";

interface AppProps {
    // Tests swap in a MemoryRouter.
    router?: ParentComponent;
    // Test seams for the screens that run drills.
    clock?: Clock;
    feedback?: Feedback;
}

/** Layout route around every page, so view transitions see every navigation, and widget taps can navigate. */
function Transitions(p: ParentProps): JSX.Element {
    installViewTransitions();

    if (isNative()) {
        const navigate = useNavigate();
        onCleanup(followWidgetRoutes((route) => navigate(route, { replace: true })));
    }

    return <>{p.children}</>;
}

export function App(props: AppProps) {
    const Root = props.router ?? Router;
    const app = useAppState();
    const feedback = props.feedback ?? createProfileFeedback(app.profile);

    return (
        <UiFeedbackContext.Provider value={feedback}>
            <Root>
                <Route component={Transitions}>
                    <Route component={Shell}>
                        <Route path="/" component={Home} />
                        <Route path="/train" component={Train} />
                        <Route path="/chunks" component={ChunkMap} />
                        <Route path="/reference" component={Reference} />
                        <Route path="/stats" component={Stats} />
                        <Route path="/profile" component={Profile} />
                        <Route path="/settings" component={Settings} />
                        <Route path="*" component={Home} />
                    </Route>
                    <Route path="/signin" component={SignIn} />
                    <Route path="/ranked" component={Ranked} />
                    <Route path="/sequence" component={Sequence} />
                    <Route path="/challenge" component={Challenge} />
                    <Route path="/practice" component={Practice} />
                    <Route
                        path="/chunks/:n"
                        component={() => <ChunkDetail clock={props.clock} feedback={props.feedback} />}
                    />
                    <Route path="/chest/:slot" component={() => <Chest feedback={props.feedback} />} />
                    <Route
                        path="/review"
                        component={() => <Review clock={props.clock} feedback={props.feedback} />}
                    />
                </Route>
            </Root>
        </UiFeedbackContext.Provider>
    );
}
