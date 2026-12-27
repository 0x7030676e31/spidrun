import { CHUNK, type Session } from "@spidrun/core";
import { createEffect, createSignal, type JSX, on, onCleanup } from "solid-js";

import { count } from "../../lib/format";
import { isCalm } from "../../lib/motion";
import { whenChanged } from "../../lib/whenChanged";
import { CloseIcon } from "../../ui/icons";
import { sparks } from "../../ui/sparks";
import type { Light } from "./light";
import styles from "./RunHeader.module.scss";
import run from "./RunScreen.module.scss";

/** How long a new light is named under the count, in ms. */
const NAMED = 1600;
/** The first light comes back after every slip, so it does without stars. */
const STARS_FROM = 2;

interface RunHeaderProps {
    session: Session;
    /** Digits typed in this run. */
    typed: number;
    /** The furthest try at a perfect pass before this one. */
    furthest: number;
    light: Light;
    onLeave: () => void;
    /** What the mode has on the right: lives or Peek. */
    children: JSX.Element;
}

/** The way out, where the player is in pi, and what the mode adds, each always in the same place. */
export function RunHeader(props: RunHeaderProps) {
    let number!: HTMLElement;
    let words!: HTMLElement;
    const isPass = () => props.session.mode === "pass";
    const shown = () => (isPass() ? props.typed : props.session.reached);
    const [named, setNamed] = createSignal<number | null>(null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    onCleanup(() => clearTimeout(timer));

    let swell: Animation | undefined;

    /** Swells and settles, from the size it has if it was still on its way. */
    const pulse = (size: number): void => {
        if (isCalm()) {
            return;
        }

        const { transform } = getComputedStyle(number);
        swell?.cancel();
        swell = number.animate(
            [
                { transform, easing: "cubic-bezier(0.33, 0, 0.3, 1)" },
                { transform: `scale(${size})`, offset: 0.32, easing: "cubic-bezier(0.45, 0, 0.2, 1)" },
                { transform: "none" },
            ],
            { duration: 720 },
        );
    };

    /** The number is where in pi the player is, so what is typed here is said under it. */
    const under = (): string => {
        const inRow = named();

        if (inRow !== null) {
            return `${count(inRow)} in a row`;
        }

        if (isPass()) {
            return `of ${CHUNK}${props.furthest > 0 ? `, best ${props.furthest}` : ""}`;
        }

        return props.session.from > 1 ? `${count(props.typed)} typed` : shown() === 1 ? "digit" : "digits";
    };

    // A hundred is often a new light too, and that is one movement.
    createEffect(
        on([() => Math.floor(shown() / CHUNK), () => props.light.step], ([hundreds, step], before) => {
            if (before && step > before[1]) {
                pulse(1.16);
            } else if (before && hundreds > before[0]) {
                pulse(1.1);
            }
        }),
    );

    whenChanged(
        () => props.light.step,
        (now, before) => {
            clearTimeout(timer);
            setNamed(null);

            if (now <= before) {
                return;
            }

            if (now >= STARS_FROM) {
                sparks(number, getComputedStyle(number).getPropertyValue("--lit"));
            }

            if (!isPass()) {
                setNamed(props.light.inRow);
                timer = setTimeout(() => setNamed(null), NAMED);
            }
        },
    );

    whenChanged(
        () => named() !== null,
        () => {
            if (!isCalm()) {
                words.animate([{ opacity: 0, transform: "translateY(3px)" }, {}], {
                    duration: 320,
                    easing: "ease-out",
                });
            }
        },
    );

    return (
        <header class={styles.bar}>
            <button type="button" class={run.close} aria-label="Leave" onClick={() => props.onLeave()}>
                <CloseIcon />
            </button>
            <output class={styles.count} aria-live="off">
                <b
                    ref={number}
                    data-lit={props.light.step || undefined}
                    style={{ "--letters": count(shown()).length, "--step": props.light.step }}
                >
                    {count(shown())}
                </b>
                <span ref={words} data-named={named() !== null || undefined}>
                    {under()}
                </span>
            </output>
            <div class={styles.right}>{props.children}</div>
        </header>
    );
}
