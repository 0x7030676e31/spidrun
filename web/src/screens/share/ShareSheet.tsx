import { type DayKey, LONGEST_NAME, type PiDigits } from "@spidrun/core";
import {
    createContext,
    createEffect,
    createMemo,
    createSignal,
    For,
    on,
    onCleanup,
    onMount,
    Show,
    useContext,
} from "solid-js";

import { rememberName } from "../../lib/dare";
import { log } from "../../lib/log";
import { rememberAs } from "../../lib/remember";
import { copyPicture, type Handed, hasShareMenu, savePicture, sharePicture } from "../../lib/share";
import { arrowTo } from "../../ui/arrows";
import { Button } from "../../ui/Button";
import { CloseIcon, SaveIcon, SlidersIcon, TickIcon } from "../../ui/icons";
import { Wearing } from "../../ui/Rho";
import { Segments } from "../../ui/Segments";
import { Sheet } from "../../ui/Sheet";
import { Swap, Unfold } from "../../ui/Unfold";
import {
    type Choices,
    cardOf,
    FIRST_CHOICES,
    inksFor,
    isDare,
    LONGEST_WORDS,
    messageOf,
    readChoices,
    type Shareable,
    tidyWords,
} from "./card";
import { painter } from "./paint";
import styles from "./ShareSheet.module.scss";
import { cardView } from "./view";

/** How long a button says what came of it. */
const SAID_FOR = 2400;
/** After the last change, before the next pictures are drawn ahead. */
const IDLE = 450;
const SHAPES = ["post", "story"] as const;
const BITS = [
    { key: "hasName", name: "Name" },
    { key: "hasDetails", name: "Details" },
    { key: "hasLink", name: "Link" },
] as const;

/** What every picture needs, for each share button of the app. */
export const Sharing = createContext<{ pi: PiDigits; today: () => DayKey }>();

interface ShareSheetProps {
    what: Shareable;
    onClose: () => void;
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** One picture and one line of text, as they will be sent. Nothing is stored about it and nothing is paid. */
export function ShareSheet(props: ShareSheetProps & { open: boolean }) {
    return (
        <Sheet
            open={props.open}
            title={props.what.kind === "run" ? "Challenge a friend" : "Share"}
            cross
            onClose={props.onClose}
        >
            <Share {...props} />
        </Sheet>
    );
}

function Share(props: ShareSheetProps) {
    const { what } = props;
    const sharing = useContext(Sharing);

    if (!sharing) {
        throw new Error("nothing can be shared outside of the app");
    }

    const today = sharing.today();
    const wearing = useContext(Wearing);
    const [choices, setChoices] = rememberAs<Choices>("share", FIRST_CHOICES, readChoices);
    const [name, setName] = rememberName();
    const [typedName, setTypedName] = createSignal(name());
    const [words, setWords] = createSignal("");
    const [isOpen, setOpen] = createSignal(false);
    const [said, setSaid] = createSignal<{ by: "share" | "save"; came: Handed } | null>(null);
    const inks = inksFor(what, today, wearing().share);
    const own = createMemo(() => ({
        words: tidyWords(words()),
        name: typedName(),
        today,
        share: wearing().share,
    }));
    const card = createMemo(() => cardOf(what, choices(), own()));
    const message = createMemo(() => messageOf(what, choices(), own()));
    const plain = inks[0]?.shows;
    const painted = painter(sharing.pi, wearing());
    let stage!: HTMLDivElement;
    let hues!: HTMLDivElement;
    let nameInput: HTMLInputElement | undefined;
    let view: ReturnType<typeof cardView> | undefined;
    let isTyping = false;
    let turn = 0;
    let timer: ReturnType<typeof setTimeout>;

    const choose = (change: Partial<Choices>): void => {
        setChoices({ ...choices(), ...change });
    };

    /** The pictures one tap away, one after the other and only while nothing else goes on. */
    const lookAhead = async (): Promise<void> => {
        const mine = ++turn;
        const now = choices();
        const next: Choices[] = [
            { ...now, isTall: !now.isTall },
            ...(isOpen() ? inks.map(({ ink }) => ({ ...now, ink })) : []),
        ];

        for (const one of next) {
            await wait(IDLE);

            if (mine !== turn) {
                return;
            }

            await view?.prepare(cardOf(what, one, own()), one.isTall);
        }
    };

    onMount(() => {
        view = cardView(stage, painted);

        createEffect(
            on([card, () => choices().isTall], ([now, isTall]) => {
                const quick = isTyping;
                isTyping = false;
                view?.show(now, isTall, quick).then(lookAhead, (error: unknown) => {
                    log("share", () => `could not draw the picture: ${error}`);
                });
            }),
        );
    });
    onCleanup(() => {
        turn++;
        view?.stop();
        clearTimeout(timer);
    });

    /** On a computer a challenge is its link, and anything else its picture. */
    const copiesPicture = (): boolean => !hasShareMenu() && !isDare(what, choices());

    const say = (by: "share" | "save", came: Handed): void => {
        clearTimeout(timer);
        setSaid(came === "closed" ? null : { by, came });
        timer = setTimeout(() => setSaid(null), SAID_FOR);
    };

    const share = async (): Promise<void> => {
        setName(typedName());
        const { text, url } = message();
        const draw = () => painted.whole(card(), choices().isTall);
        const came = copiesPicture() ? await copyPicture(draw) : await sharePicture(draw, text, url);

        if (came === "sent") {
            props.onClose();
        } else {
            say("share", came);
        }
    };

    const save = async (): Promise<void> => {
        say("save", await savePicture(() => painted.whole(card(), choices().isTall)));
    };

    const shareLabel = (): string => {
        switch (said()?.by === "share" ? said()?.came : null) {
            case "copied":
                return "Copied";
            case "failed":
                return "That didn't work. Try again?";
            default:
                return hasShareMenu() ? "Share" : copiesPicture() ? "Copy picture" : "Copy the link";
        }
    };

    const saveLabel = (): string => {
        switch (said()?.by === "save" ? said()?.came : null) {
            case "saved":
                return "Saved";
            case "failed":
                return "Could not be saved";
            default:
                return "Save picture";
        }
    };

    return (
        <form
            class={styles.share}
            data-open={isOpen() || undefined}
            data-named={choices().hasName || undefined}
            onSubmit={(event) => {
                event.preventDefault();
                void share();
            }}
        >
            <div ref={stage} class={styles.stage} role="img" aria-label={message().text} />
            <Swap value={isOpen() ? "looks" : "send"}>
                {(side) => (
                    <Show
                        when={side === "looks"}
                        fallback={
                            <div class={styles.send}>
                                <Segments
                                    bare
                                    title="Shape"
                                    options={SHAPES}
                                    name={(shape) => (shape === "post" ? "Post" : "Story")}
                                    picked={choices().isTall ? "story" : "post"}
                                    onPick={(shape) => choose({ isTall: shape === "story" })}
                                />
                                <Button kind="main" type="submit">
                                    {shareLabel()}
                                </Button>
                                <div class={styles.more}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setOpen(true);
                                            void lookAhead();
                                        }}
                                    >
                                        <SlidersIcon />
                                        Customize
                                    </button>
                                    <button type="button" onClick={() => void save()}>
                                        <SaveIcon />
                                        {saveLabel()}
                                    </button>
                                </div>
                            </div>
                        }
                    >
                        <div class={styles.choices}>
                            <div
                                ref={hues}
                                class={styles.hues}
                                role="radiogroup"
                                tabIndex={-1}
                                aria-label="Color"
                                onKeyDown={(event) => {
                                    const at = inks.findIndex(({ ink }) => ink === choices().ink);
                                    const next = arrowTo(event, at, inks.length);
                                    const picked = inks[next ?? -1];

                                    if (next !== null && picked) {
                                        choose({ ink: picked.ink });
                                        hues.querySelectorAll("button")[next]?.focus();
                                    }
                                }}
                            >
                                <For each={inks}>
                                    {({ ink, name: called, shows }) => {
                                        // One that this card doesn't offer counts as its own.
                                        const isPicked = () =>
                                            ink ===
                                            (inks.some((one) => one.ink === choices().ink)
                                                ? choices().ink
                                                : null);

                                        return (
                                            // biome-ignore lint/a11y/useSemanticElements: a radio input can't be the dot itself.
                                            <button
                                                type="button"
                                                role="radio"
                                                aria-label={called}
                                                aria-checked={isPicked()}
                                                tabIndex={isPicked() ? 0 : -1}
                                                style={{ "--ink": shows ?? plain }}
                                                onClick={() => choose({ ink })}
                                            >
                                                <i class={styles.dot} />
                                            </button>
                                        );
                                    }}
                                </For>
                            </div>
                            <div class={styles.bits}>
                                <For each={BITS}>
                                    {({ key, name: called }) => (
                                        <button
                                            type="button"
                                            aria-pressed={choices()[key]}
                                            onClick={() => {
                                                choose({ [key]: !choices()[key] });

                                                if (key === "hasName" && choices().hasName && !typedName()) {
                                                    requestAnimationFrame(() => nameInput?.focus());
                                                }
                                            }}
                                        >
                                            <i class={styles.tick} aria-hidden="true">
                                                <TickIcon />
                                            </i>
                                            {called}
                                        </button>
                                    )}
                                </For>
                            </div>
                            <Field
                                label="Your own text"
                                hint={cardOf(what, choices(), { ...own(), words: "" }).line}
                                value={words()}
                                longest={LONGEST_WORDS}
                                onType={(next) => {
                                    isTyping = true;
                                    setWords(next);
                                }}
                            />
                            <Unfold when={choices().hasName || null}>
                                {() => (
                                    <Field
                                        ref={(input) => {
                                            nameInput = input;
                                        }}
                                        label="Your name"
                                        hint="Your name"
                                        value={typedName()}
                                        longest={LONGEST_NAME}
                                        isName
                                        onType={(next) => {
                                            isTyping = true;
                                            setTypedName(next);
                                        }}
                                    />
                                )}
                            </Unfold>
                            <Button kind="second" onClick={() => setOpen(false)}>
                                Done
                            </Button>
                        </div>
                    </Show>
                )}
            </Swap>
            {/* Outside the buttons, which would lose their names to it. */}
            <span class={styles.said} role="status">
                {said() ? (said()?.by === "share" ? shareLabel() : saveLabel()) : ""}
            </span>
        </form>
    );
}

function Field(props: {
    ref?: (input: HTMLInputElement) => void;
    label: string;
    hint: string;
    value: string;
    longest: number;
    isName?: boolean;
    onType: (value: string) => void;
}) {
    let input!: HTMLInputElement;

    onMount(() => props.ref?.(input));

    return (
        <div class={styles.field}>
            <input
                ref={input}
                type="text"
                aria-label={props.label}
                placeholder={props.hint}
                value={props.value}
                maxLength={props.longest}
                autocomplete={props.isName ? "nickname" : "off"}
                autocapitalize={props.isName ? "words" : "sentences"}
                enterkeyhint="done"
                onInput={(event) => props.onType(event.currentTarget.value)}
                onKeyDown={(event) => {
                    // Done with the words, not with the picture.
                    if (event.key === "Enter") {
                        event.preventDefault();
                        input.blur();
                    }
                }}
            />
            <button
                type="button"
                aria-label={`Clear ${props.label.toLowerCase()}`}
                data-shown={props.value !== "" || undefined}
                inert={props.value === ""}
                onClick={() => {
                    props.onType("");
                    input.focus();
                }}
            >
                <CloseIcon />
            </button>
        </div>
    );
}
