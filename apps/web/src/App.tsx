import { Route, Router } from "@solidjs/router";
import type { ParentComponent } from "solid-js";

import Challenge from "./screens/Challenge";
import ChunkDetail from "./screens/ChunkDetail";
import ChunkMap from "./screens/ChunkMap";
import Home from "./screens/Home";
import Practice from "./screens/Practice";
import Ranked from "./screens/Ranked";
import Reference from "./screens/Reference";
import Review from "./screens/Review";
import Sequence from "./screens/Sequence";
import Settings from "./screens/Settings";
import SignIn from "./screens/SignIn";

interface AppProps {
    // Tests swap in a MemoryRouter.
    router?: ParentComponent;
}

export function App(props: AppProps) {
    const Root = props.router ?? Router;

    return (
        <Root>
            <Route path="/" component={Home} />
            <Route path="/signin" component={SignIn} />
            <Route path="/ranked" component={Ranked} />
            <Route path="/sequence" component={Sequence} />
            <Route path="/challenge" component={Challenge} />
            <Route path="/practice" component={Practice} />
            <Route path="/chunks" component={ChunkMap} />
            <Route path="/chunks/:n" component={ChunkDetail} />
            <Route path="/review" component={Review} />
            <Route path="/reference" component={Reference} />
            <Route path="/settings" component={Settings} />
            <Route path="*" component={Home} />
        </Root>
    );
}
