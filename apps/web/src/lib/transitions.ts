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

async function waitFor(done: () => boolean): Promise<void> {
    for (let i = 0; i < COMMIT_MAX_POLLS; i++) {
        await new Promise((resolve) => setTimeout(resolve, i === 0 ? 0 : COMMIT_POLL_MS));

        if (done()) {
            return;
        }
    }
}

function waitForCommit(to: string): Promise<void> {
    const target = to.split(/[?#]/)[0] ?? to;

    return waitFor(() => window.location.pathname === target);
}

// True while a page change commits inside its transition. A screen it tears down may still swap its view;
// that swap must not start a transition of its own, which would cut the page's slide short.
let pageChanging = false;

async function changePage(commit: () => Promise<void>): Promise<void> {
    pageChanging = true;

    try {
        await commit();
    } finally {
        pageChanging = false;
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
        // Browser back and forward arrive as a history delta. The router replays those asynchronously,
        // so the new page can't be awaited, and browsers draw their own back gesture anyway.
        const to = e.to;

        if (e.defaultPrevented || typeof to === "number" || !animationsAllowed()) {
            return;
        }

        const kind = transitionKind(e.from.pathname, to);

        e.preventDefault();
        document.documentElement.dataset.nav = kind;
        document.startViewTransition(() =>
            changePage(async () => {
                e.retry(true);
                await waitForCommit(to);
            }),
        );
    });
}

/**
 * A view change inside one page, such as set-up to run or run to results, animated like a navigation.
 * `update` must change the view synchronously; it runs at once when motion is off.
 */
export function swapView(kind: TransitionKind, update: () => void): void {
    if (!animationsAllowed() || pageChanging) {
        update();
        return;
    }

    document.documentElement.dataset.nav = kind;
    document.startViewTransition(update);
}

/** Goes back a page with the back slide; Android's back button uses it, since history moves don't animate. */
export function animatedBack(): void {
    if (!animationsAllowed()) {
        window.history.back();
        return;
    }

    const from = window.location.href;

    document.documentElement.dataset.nav = "back";
    document.startViewTransition(() =>
        changePage(async () => {
            window.history.back();
            await waitFor(() => window.location.href !== from);
        }),
    );
}
