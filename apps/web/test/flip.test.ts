import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { flip } from "../src/lib/flip";

const animate = vi.fn();

function reducedMotion(matches: boolean): void {
    vi.stubGlobal(
        "matchMedia",
        vi.fn((query: string) => ({ matches: matches && query.includes("reduce"), media: query })),
    );
}

function tracked(top: () => number): HTMLElement {
    const element = document.createElement("div");
    element.dataset.flip = "";
    element.getBoundingClientRect = () => ({ top: top() }) as DOMRect;

    return element;
}

describe("flip", () => {
    let root: HTMLElement;
    let moved = false;

    beforeEach(() => {
        root = document.createElement("div");
        moved = false;
        Element.prototype.animate = animate;
        reducedMotion(false);
    });

    afterEach(() => {
        animate.mockReset();
        // jsdom has no Web Animations API.
        Reflect.deleteProperty(Element.prototype, "animate");
        vi.unstubAllGlobals();
    });

    it("slides each tracked element from where it was to where the update put it", () => {
        const below = tracked(() => (moved ? 140 : 100));
        root.append(below);

        flip(root, () => {
            moved = true;
        });

        expect(moved).toBe(true);
        expect(animate).toHaveBeenCalledWith(
            [{ transform: "translateY(-40px)" }, { transform: "none" }],
            expect.objectContaining({ duration: expect.any(Number) }),
        );
    });

    it("leaves elements that did not move alone", () => {
        root.append(tracked(() => 100));

        flip(root, () => {
            moved = true;
        });

        expect(animate).not.toHaveBeenCalled();
    });

    it("leaves elements the update removed alone", () => {
        const gone = tracked(() => (moved ? 0 : 100));
        root.append(gone);

        flip(root, () => {
            gone.remove();
            moved = true;
        });

        expect(animate).not.toHaveBeenCalled();
    });

    it("only updates under reduced motion", () => {
        reducedMotion(true);
        root.append(tracked(() => (moved ? 140 : 100)));

        flip(root, () => {
            moved = true;
        });

        expect(moved).toBe(true);
        expect(animate).not.toHaveBeenCalled();
    });

    it("only updates where the browser can't animate elements", () => {
        Reflect.deleteProperty(Element.prototype, "animate");
        root.append(tracked(() => (moved ? 140 : 100)));

        flip(root, () => {
            moved = true;
        });

        expect(moved).toBe(true);
    });
});
