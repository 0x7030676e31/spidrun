import { createSignal, For, onCleanup, onMount } from "solid-js";
import { Portal } from "solid-js/web";

import { feedback } from "../../lib/feedback";
import { PAD_OPTIONS, type PadLook, padLook, setPadLook } from "../../lib/settings";
import { BackBar } from "../../ui/BackBar";
import { onKey } from "../../ui/onKey";
import { Segments } from "../../ui/Segments";
import { Keypad } from "../run/Keypad";
import styles from "./Keyboard.module.scss";

const NAMES: { [Name in keyof PadLook]: { title: string; options: Record<PadLook[Name], string> } } = {
    order: { title: "Numbers", options: { phone: "1 2 3 on top", calculator: "7 8 9 on top" } },
    size: { title: "Size", options: { s: "Small", m: "Medium", l: "Large" } },
    keys: { title: "Keys", options: { square: "Square", wide: "Wide" } },
    place: { title: "Place", options: { left: "Left", middle: "Middle", right: "Right" } },
    zero: { title: "Zero", options: { left: "Left", middle: "Middle", right: "Right", wide: "Wide" } },
};

/** The keypad's own settings above the keypad itself, so every change shows at once and at its real size. */
export function Keyboard(props: { onBack: () => void }) {
    const [down, setDown] = createSignal<number | null>(null);
    const names = () =>
        (Object.keys(NAMES) as (keyof PadLook)[]).filter(
            (name) => name !== "place" || padLook().keys === "square",
        );

    onKey((event) => {
        if (/^\d$/.test(event.key) && !event.repeat) {
            setDown(Number(event.key));
            feedback("key");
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
                <For each={names()}>{(name) => <Option name={name} />}</For>
            </div>
            <div class={styles.hold}>
                <Keypad down={down()} onDigit={() => feedback("key")} />
            </div>
        </main>
    );
}

function Option<Name extends keyof PadLook>(props: { name: Name }) {
    const { title, options } = NAMES[props.name];

    return (
        <div class={styles.option}>
            <b aria-hidden="true">{title}</b>
            <Segments<PadLook[Name]>
                title={title}
                bare
                options={PAD_OPTIONS[props.name]}
                name={(id) => options[id]}
                picked={padLook()[props.name]}
                onPick={(id) => setPadLook({ ...padLook(), [props.name]: id })}
            />
        </div>
    );
}

/** The same in front of a run, which waits behind it. */
export function KeyboardOver(props: { onBack: () => void }) {
    let dialog!: HTMLDialogElement;

    onMount(() => dialog.showModal());

    onKey((event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            props.onBack();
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
                <Keyboard onBack={props.onBack} />
            </dialog>
        </Portal>
    );
}
