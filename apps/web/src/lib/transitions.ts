import { type BeforeLeaveEventArgs, useBeforeLeave } from "@solidjs/router";

export type TransitionKind = "fade" | "forward" | "back";

// Pages a level below the tabs. Every other path counts as a tab-level page.
const DEEPER = ["/settings", "/practice", "/sequence", "/review", "/challenge", "/ranked", "/signin"];

export function routeDepth(path: string): number {
    const pathname = path.split(/[?#]/)[0] ?? "";

    return DEEPER.includes(pathname) || /^\/chunks\/[^/]+$/.test(pathname) ? 1 : 0;
}

export function transitionKind(from: string, to: string): TransitionKind {
    const delta = routeDepth(to) - routeDepth(from);

    return delta > 0 ? "forward" : delta < 0 ? "back" : "fade";
}

// Rendering is paused while a view transition starts, so animation frames never fire there: poll with timers.
const COMMIT_POLL_MS = 10;
const COMMIT_MAX_POLLS = 30;

async function waitForCommit(to: string | number): Promise<void> {
    const target = typeof to === "string" ? (to.split(/[?#]/)[0] ?? to) : null;

    for (let i = 0; i < COMMIT_MAX_POLLS; i++) {
        await new Promise((resolve) => setTimeout(resolve, i === 0 ? 0 : COMMIT_POLL_MS));

        if (target === null || window.location.pathname === target) {
            return;
        }
    }
}

function animationsAllowed(): boolean {
    return (
        typeof document.startViewTransition === "function" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches !== true
    );
}

/** Wraps every router navigation in a view transition; `data-nav` on <html> picks the animation. */
export function installViewTransitions(): void {
    useBeforeLeave((e: BeforeLeaveEventArgs) => {
        if (e.defaultPrevented || !animationsAllowed()) {
            return;
        }

        // Browser back and forward arrive as a history delta rather than a path.
        const kind =
            typeof e.to === "number"
                ? e.to < 0
                    ? "back"
                    : "forward"
                : transitionKind(e.from.pathname, e.to);

        e.preventDefault();
        document.documentElement.dataset.nav = kind;
        document.startViewTransition(async () => {
            e.retry(true);
            await waitForCommit(e.to);
        });
    });
}
