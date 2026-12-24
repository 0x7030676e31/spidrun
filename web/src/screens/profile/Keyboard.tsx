import type { Input } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount } from "solid-js";
import { Portal } from "solid-js/web";

import { feedback } from "../../lib/feedback";
import { isCalm } from "../../lib/motion";
import {
    FIRST_PAD,
    INPUTS,
    input,
    PAD_OPTIONS,
    type PadLook,
    padLook,
    setInput,
    setPadLook,
} from "../../lib/settings";
import { BackBar } from "../../ui/BackBar";
import { onKey } from "../../ui/onKey";
import { openModal } from "../../ui/openModal";
import { Segments } from "../../ui/Segments";
import { Unfold } from "../../ui/Unfold";
import { Keypad } from "../run/Keypad";
import type { Tool } from "../run/typing";
import styles from "./Keyboard.module.scss";

const NAMES: { [Name in keyof PadLook]: { title: string; options: Record<PadLook[Name], string> } } = {
    order: { title: "Numbers", options: { phone: "1 2 3 on top", calculator: "7 8 9 on top" } },
    size: { title: "Size", options: { s: "Small", m: "Medium", l: "Large" } },
    keys: { title: "Keys", options: { square: "Square", wide: "Wide" } },
    place: { title: "Place", options: { left: "Left", middle: "Middle", right: "Right" } },
    zero: { title: "Zero", options: { left: "Left", middle: "Middle", right: "Right", wide: "Wide" } },
    check: { title: "Check key", options: { left: "Left", right: "Right" } },
};

export const INPUT_NAMES: Record<Input, string> = { classic: "Classic", runway: "Runway" };

const INPUT_TEXTS: Record<Input, string> = {
    classic: "Every digit counts the moment you press it.",
    runway: "Type ahead, fix what you like, then check it all at once.",
};

/** The keypad's own settings above the keypad itself, so every change shows at once and at its real size. */
export function Keyboard(props: { hint?: string; onBack: () => void }) {
    const [down, setDown] = createSignal<number | Tool | null>(null);
    const isRunway = () => input() === "runway";
    const fits = (name: keyof PadLook): boolean =>
        (name !== "place" || padLook().keys === "square") && (name !== "check" || isRunway());

    onKey((event) => {
        if (/^\d$/.test(event.key) && !event.repeat) {
            setDown(Number(event.key));
            feedback("key");
        } else if (isRunway() && event.key === "Backspace") {
            setDown("back");
        }
    });

    onMount(() => {
        const lift = (): void => {
            setDown(null);
        };

        window.addEventListener("keyup", lift);
        onCleanup(() => window.removeEventListener("keyup", lift));
    });

    return (
        <main class={styles.keyboard}>
            <BackBar title="Keyboard" onBack={props.onBack} />
            <div class={styles.options}>
                <div class={styles.option}>
                    <b aria-hidden="true">Input</b>
                    <Segments
                        title="Input"
                        bare
                        options={INPUTS}
                        name={(id) => INPUT_NAMES[id]}
                        picked={input()}
                        onPick={setInput}
                    />
                    <p>
                        <span>
                            {INPUT_TEXTS[input()]} {props.hint}
                        </span>
                        <span aria-hidden="true" class={styles.measure}>
                            {INPUT_TEXTS.classic} {props.hint}
                        </span>
                        <span aria-hidden="true" class={styles.measure}>
                            {INPUT_TEXTS.runway} {props.hint}
                        </span>
                    </p>
                </div>
                <For each={Object.keys(NAMES) as (keyof PadLook)[]}>
                    {(name) => (
                        <div>
                            <Unfold when={fits(name) || null}>{() => <Option name={name} />}</Unfold>
                        </div>
                    )}
                </For>
            </div>
            <div class={styles.hold}>
                <Keypad
                    down={down()}
                    onDigit={() => feedback("key")}
                    onTool={isRunway() ? () => feedback("key") : undefined}
                />
            </div>
        </main>
    );
}

function Option<Name extends keyof PadLook>(props: { name: Name }) {
    const { title, options } = NAMES[props.name];
    /** Runway's row has no room for a wide zero. */
    const open = () =>
        PAD_OPTIONS[props.name].filter(
            (id) => id !== "wide" || props.name !== "zero" || input() === "classic",
        );
    const picked = () => open().find((id) => id === padLook()[props.name]) ?? FIRST_PAD[props.name];

    return (
        <div class={styles.option}>
            <b aria-hidden="true">{title}</b>
            <Segments<PadLook[Name]>
                title={title}
                bare
                options={open()}
                name={(id) => options[id]}
                picked={picked()}
                onPick={(id) => setPadLook({ ...padLook(), [props.name]: id })}
            />
        </div>
    );
}

/** The same in front of another screen, which stays as it is behind it. */
export function KeyboardOver(props: { hint?: string; onBack: () => void }) {
    let dialog!: HTMLDialogElement;

    let isGoing = false;

    onMount(() => openModal(dialog));

    const goBack = async (): Promise<void> => {
        if (isGoing) {
            return;
        }

        isGoing = true;

        if (!isCalm()) {
            await dialog.animate(
                [
                    { opacity: 1, transform: "none" },
                    { opacity: 0, transform: "translateX(24px)" },
                ],
                { duration: 150, easing: "ease-in", fill: "forwards" },
            ).finished;
        }

        props.onBack();
    };

    onKey((event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            void goBack();
        }
    });

    return (
        <Portal>
            <dialog
                ref={dialog}
                class={styles.over}
                aria-label="Keyboard"
                onCancel={(event) => event.preventDefault()}
            >
                <Keyboard hint={props.hint} onBack={() => void goBack()} />
            </dialog>
        </Portal>
    );
}
