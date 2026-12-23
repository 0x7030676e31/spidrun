const MOVES = new Set(["Tab", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"]);

/**
 * Focus rings are for people on a keyboard. Android's web view also draws them after its back and volume keys, and
 * for whatever a screen puts the focus on, so `data-touch` turns them off until a key is really used.
 */
export function watchFocusRing(): void {
    const root = document.documentElement;
    const touch = (): void => {
        root.dataset.touch = "";
    };

    if (window.matchMedia("(pointer: coarse)").matches) {
        touch();
    }

    window.addEventListener("pointerdown", touch, true);
    window.addEventListener(
        "keydown",
        ({ key, isTrusted }) => {
            if (isTrusted && (key.length === 1 || MOVES.has(key))) {
                delete root.dataset.touch;
            }
        },
        true,
    );
}
