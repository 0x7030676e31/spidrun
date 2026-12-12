import type { BeforeLeaveEventArgs } from "@solidjs/router";
import { afterEach, expect, it, vi } from "vitest";

import { installViewTransitions } from "../src/lib/transitions";

let listener: ((e: BeforeLeaveEventArgs) => void) | undefined;

vi.mock("@solidjs/router", () => ({
    useBeforeLeave: (fn: (e: BeforeLeaveEventArgs) => void) => {
        listener = fn;
    },
}));

afterEach(() => {
    Reflect.deleteProperty(document, "startViewTransition");
});

it("leaves browser back and forward to the browser", () => {
    const startViewTransition = vi.fn();
    const preventDefault = vi.fn();

    Object.assign(document, { startViewTransition });
    installViewTransitions();
    listener?.({
        to: -1,
        from: { pathname: "/chunks/3" },
        defaultPrevented: false,
        preventDefault,
        retry: vi.fn(),
    } as unknown as BeforeLeaveEventArgs);

    expect(preventDefault).not.toHaveBeenCalled();
    expect(startViewTransition).not.toHaveBeenCalled();
});
