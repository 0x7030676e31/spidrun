import type { PiDigits } from "@spidrun/core";
import { createSignal, For, type JSX, onCleanup, onMount, Show } from "solid-js";

import type { Account } from "../account/account";
import { count } from "../lib/format";
import { CloseIcon } from "../ui/icons";
import { openModal } from "../ui/openModal";
import { stopTyping, type Typing, typeALot, typeAlong } from "./autopilot";
import styles from "./DevTools.module.scss";
import { ALL_DESIGNS, type Design as DesignChoice, designOf, pickDesign } from "./designs";
import { LOOKS, type LookId, lookOf, pickLook } from "./look";
import { PLAYERS, type PlayerId } from "./players";
import { SCENES } from "./scenes";
import { playAs } from "./start";

const HEIGHT = "spidrun:dev:handle";
/** A finger that moved less than this pressed the handle instead of moving it. */
const STILL = 6;

interface DevToolsProps {
    account: Account;
    pi: PiDigits;
    player: PlayerId | null;
}

const designs = Object.entries(ALL_DESIGNS);
const idsOf = <Id extends string>(all: Readonly<Record<Id, unknown>>): Id[] => Object.keys(all) as Id[];

/** A handle at the edge of the screen and the panel behind it. */
export function DevTools(props: DevToolsProps) {
    const [open, setOpen] = createSignal(false);

    return (
        <>
            <Handle onPress={() => setOpen(true)} />
            <Show when={open()}>
                <Panel {...props} onClose={() => setOpen(false)} />
            </Show>
        </>
    );
}

function Handle(props: { onPress: () => void }) {
    const [top, setTop] = createSignal(Number(localStorage.getItem(HEIGHT) ?? 0.42));
    let from: { y: number; top: number } | null = null;
    let moved = false;

    const move = (event: PointerEvent): void => {
        if (from !== null) {
            moved ||= Math.abs(event.clientY - from.y) > STILL;
            setTop(Math.min(0.9, Math.max(0.05, from.top + (event.clientY - from.y) / window.innerHeight)));
        }
    };

    return (
        <button
            type="button"
            class={styles.handle}
            style={{ top: `${100 * top()}%` }}
            aria-label="Dev tools"
            onPointerDown={(event) => {
                from = { y: event.clientY, top: top() };
                moved = false;
                event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={move}
            onPointerUp={() => {
                from = null;
                localStorage.setItem(HEIGHT, String(top()));
            }}
            onClick={() => !moved && props.onPress()}
        >
            Dev
        </button>
    );
}

function Panel(props: DevToolsProps & { onClose: () => void }) {
    let dialog!: HTMLDialogElement;
    const { account } = props;
    const isTyping = () => {
        const session = account.session();

        return session !== null && session.endedAt === null;
    };

    const type = (typing: Typing): void => {
        props.onClose();
        void typeAlong(account, props.pi, typing);
    };

    onMount(() => {
        // Keys pressed in here are not for the screen behind it.
        const keep = (event: KeyboardEvent): void => {
            event.stopImmediatePropagation();

            if (event.key === "Escape") {
                event.preventDefault();
                props.onClose();
            }
        };

        stopTyping();
        openModal(dialog);
        window.addEventListener("keydown", keep, true);
        onCleanup(() => window.removeEventListener("keydown", keep, true));
    });

    return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Escape does the same.
        <dialog
            ref={dialog}
            class={styles.panel}
            aria-label="Dev tools"
            onClick={(event) => event.target === dialog && props.onClose()}
        >
            <header>
                <h2>Dev tools</h2>
                <p>
                    {__APP_VERSION__}, {__APP_COMMIT__}
                </p>
                <button type="button" aria-label="Close" onClick={() => props.onClose()}>
                    <CloseIcon />
                </button>
            </header>
            <div class={styles.body}>
                <Show
                    when={isTyping()}
                    fallback={
                        <Group name="Type a lot for me, for the XP">
                            <For each={[1000, 10_000, 50_000]}>
                                {(many) => (
                                    <Chip
                                        onPress={() => {
                                            props.onClose();
                                            void typeALot(account, props.pi, many);
                                        }}
                                    >
                                        {count(many)} digits
                                    </Chip>
                                )}
                            </For>
                        </Group>
                    }
                >
                    <Group name="Type for me">
                        <Chip onPress={() => type({ to: 5 })}>5 digits</Chip>
                        <Chip onPress={() => type({ to: 25 })}>25 digits</Chip>
                        <Chip onPress={() => type({ to: "end" })}>All of it</Chip>
                        <Chip onPress={() => type({ to: 0, slips: 1 })}>A slip</Chip>
                    </Group>
                </Show>
                <Show when={designs.length > 0}>
                    <h3>Designs</h3>
                    <For each={designs}>{([id, design]) => <Design id={id} design={design} />}</For>
                </Show>
                <h3>Open a screen</h3>
                <For each={Object.entries(SCENES)}>
                    {([name, scenes]) => (
                        <Group name={name}>
                            <For each={scenes}>
                                {(scene) => (
                                    <Chip onPress={() => playAs(scene.player, scene)}>{scene.name}</Chip>
                                )}
                            </For>
                        </Group>
                    )}
                </For>
                <h3>Play as</h3>
                <Group name="Starts that player over. Your own progress is kept apart.">
                    <Chip on={props.player === null} onPress={() => playAs(null)}>
                        Me
                    </Chip>
                    <For each={idsOf(PLAYERS)}>
                        {(id) => (
                            <Chip on={props.player === id} onPress={() => playAs(id)}>
                                {PLAYERS[id].name}
                            </Chip>
                        )}
                    </For>
                </Group>
                <h3>Look</h3>
                <For each={idsOf(LOOKS)}>{(id) => <Look id={id} />}</For>
            </div>
        </dialog>
    );
}

function Design(props: { id: string; design: DesignChoice }) {
    const { id } = props;
    const { name, options } = props.design;

    return (
        <Group name={name}>
            <For each={Object.entries(options)}>
                {([option, label]) => (
                    <Chip on={designOf(id) === option} onPress={() => pickDesign(id, option)}>
                        {label}
                    </Chip>
                )}
            </For>
        </Group>
    );
}

function Look(props: { id: LookId }) {
    const { id } = props;
    const { name, options } = LOOKS[id];
    const [picked, setPicked] = createSignal(lookOf(id));

    return (
        <Group name={name}>
            <For each={Object.entries(options)}>
                {([option, label]) => (
                    <Chip
                        on={picked() === option}
                        onPress={() => {
                            pickLook(id, option);
                            setPicked(option);
                        }}
                    >
                        {label}
                    </Chip>
                )}
            </For>
        </Group>
    );
}

function Group(props: { name: string; children: JSX.Element }) {
    return (
        <section>
            <p>{props.name}</p>
            <div>{props.children}</div>
        </section>
    );
}

function Chip(props: { on?: boolean; onPress: () => void; children: JSX.Element }) {
    return (
        <button type="button" aria-pressed={props.on} onClick={() => props.onPress()}>
            {props.children}
        </button>
    );
}
