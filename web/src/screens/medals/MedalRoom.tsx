import type { ChunkMedal, MedalId, PiDigits } from "@spidrun/core";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";

import { count } from "../../lib/format";
import { MEDAL_NAMES, metalOf, metalStyle, xpWords } from "../../lib/medalLook";
import { startShow } from "../../lib/show";
import { settle } from "../../lib/timeline";
import { chunkCount } from "../../lib/words";
import { CloseIcon, NextIcon } from "../../ui/icons";
import { Medal } from "../../ui/Medal";
import { openModal } from "../../ui/openModal";
import { ChunkFace } from "../learn/Node";
import { aura, type Drift } from "../result/aura";
import { ShareButton } from "../share/ShareButton";
import styles from "./MedalRoom.module.scss";
import { pullUp } from "./pullUp";

/** Each moves in its own way, and circles of digits turn behind it. They get livelier from Bronze to Crown. */
const MOTION: Record<MedalId, Drift & { circles: number }> = {
    bronze: { move: "rise", shape: "dot", count: 5, life: 3.4, circles: 1 },
    silver: { move: "twinkle", shape: "star", count: 5, life: 1.8, circles: 2 },
    gold: { move: "rise", shape: "star", count: 10, life: 3, circles: 2 },
    emerald: { move: "fall", shape: "leaf", count: 10, life: 5, circles: 3 },
    diamond: { move: "twinkle", shape: "gem", count: 12, life: 1.6, circles: 3 },
    amethyst: { move: "orbit", shape: "gem", count: 8, life: 6, circles: 3 },
    ruby: { move: "rise", shape: "dot", count: 24, life: 2.4, circles: 4 },
    sapphire: { move: "orbit", shape: "star", count: 14, life: 7, circles: 4 },
    crown: { move: "fall", shape: "petal", count: 26, life: 4.6, circles: 4 },
};
const CROWN_COLORS = ["#ffc21a", "#ff6469", "#fff5af", "#86dcfa"];
/** Warm metals fade into a warm dark, or they turn to mud. */
const WARM: readonly MedalId[] = ["bronze", "gold", "ruby", "crown"];
/** Chunks listed at first, and how many more each time the end comes near. */
const PAGE = 40;

interface MedalRoomProps {
    medal: MedalId;
    /** Every chunk that has it. */
    chunks: readonly ChunkMedal[];
    pi: PiDigits;
    going: boolean;
    onVisit: (chunk: number) => void;
    onClose: () => void;
}

/** One medal with the whole screen, and the chunks that have it pulled up from the bottom. */
export function MedalRoom(props: MedalRoomProps) {
    const { medal } = props;
    const chunks = [...props.chunks].sort((a, b) => b.xp - a.xp || a.chunk - b.chunk);
    const { circles, ...drift } = MOTION[medal];
    const [rim, edge] = metalOf(medal);
    const isTop = medal === "crown";
    const total = chunks.reduce((sum, { xp }) => sum + xp, 0);
    const [counted, setCounted] = createSignal(0);
    const [isOpen, setOpen] = createSignal(false);
    const [listed, setListed] = createSignal(PAGE);
    const show = startShow();
    let room!: HTMLDialogElement;
    let around!: HTMLDivElement;
    let art!: HTMLDivElement;
    let panel!: HTMLDivElement;
    let grip!: HTMLButtonElement;
    let list!: HTMLUListElement;
    let rest = (_: boolean): void => {};

    onMount(() => {
        const first = (chunks[0]?.chunk ?? 1) * 100;
        openModal(room);
        rest = pullUp({ room, panel, grip, list, onOpen: setOpen });
        const back = aura(around, props.pi.slice(first - 99, first), art.clientWidth / 2, circles);
        back.drift(drift, isTop ? CROWN_COLORS : [rim, "#fff", edge]);

        // A Crown has nothing left to reach, so its XP is only counted.
        if (isTop) {
            void show.move(1100, (k) => setCounted(Math.round(total * settle(k))));
        }

        // Before the sheet it may have been opened from.
        const onKey = (event: KeyboardEvent): void => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                props.onClose();
            }
        };
        window.addEventListener("keydown", onKey, true);
        onCleanup(() => {
            window.removeEventListener("keydown", onKey, true);
            back.stop();
            show.stop();
        });
    });

    return (
        <dialog
            ref={room}
            class={styles.room}
            style={metalStyle(medal)}
            data-warm={WARM.includes(medal) || undefined}
            data-going={props.going || undefined}
            aria-label={`${MEDAL_NAMES[medal]} medal`}
            onCancel={(event) => event.preventDefault()}
        >
            <div class={styles.stage}>
                <div class={styles.lift}>
                    <div ref={around} class={styles.around} aria-hidden="true" />
                    <div ref={art} class={styles.art}>
                        <Medal medal={medal} />
                    </div>
                </div>
            </div>
            <div ref={panel} class={styles.panel}>
                <button
                    ref={grip}
                    type="button"
                    class={styles.grip}
                    aria-expanded={isOpen()}
                    onClick={() => rest(!isOpen())}
                >
                    <strong>{MEDAL_NAMES[medal]}</strong>
                    <Show when={isTop}>
                        <span class={styles.total}>{count(counted())} XP, and counting</span>
                    </Show>
                    <span class={styles.many}>
                        {chunkCount(chunks.length)}
                        <NextIcon />
                    </span>
                </button>
                <ul
                    ref={list}
                    aria-label="Chunks with this medal"
                    data-open={isOpen() || undefined}
                    onScroll={() => {
                        if (list.scrollTop + 2 * list.clientHeight > list.scrollHeight) {
                            setListed((many) => Math.min(chunks.length, many + PAGE));
                        }
                    }}
                >
                    <For each={chunks.slice(0, listed())}>
                        {(own) => (
                            <li>
                                <button type="button" onClick={() => props.onVisit(own.chunk)}>
                                    <span class={styles.face} aria-hidden="true">
                                        <ChunkFace chunk={own.chunk} state="done" medal={medal} />
                                    </span>
                                    <span class={styles.words}>
                                        <b>Chunk {count(own.chunk)}</b>
                                        <small>{xpWords(own)}</small>
                                    </span>
                                    <NextIcon />
                                </button>
                            </li>
                        )}
                    </For>
                </ul>
            </div>
            <div class={styles.share}>
                <ShareButton bright what={{ kind: "medal", medal, chunks: chunks.length }} />
            </div>
            <button type="button" class={styles.cross} aria-label="Close" onClick={() => props.onClose()}>
                <CloseIcon />
            </button>
        </dialog>
    );
}
