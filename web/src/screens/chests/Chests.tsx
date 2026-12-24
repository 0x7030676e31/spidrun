import { type Chest, type PiDigits, type Tier, tierAfter } from "@spidrun/core";
import { batch, createEffect, createSignal, on, Show } from "solid-js";

import type { Account, Opened, Reply } from "../../account/account";
import { linger } from "../../lib/linger";
import { ChestScreen } from "./ChestScreen";
import { OpenedSheet } from "./OpenedSheet";

const LEAVE = 240;
/** Until a sheet is all the way up. */
const COVERED = 320;

interface ChestsProps {
    account: Account;
    pi: PiDigits;
    /** The chest to open, or several to open at once. Null when none is. */
    chests: readonly Chest[] | null;
    /** Several are being opened, and what was in them doesn't cover the page yet. */
    onBusy: (isBusy: boolean) => void;
    onDone: () => void;
}

/** Chests being opened, in front of whatever asked for it. */
export function Chests(props: ChestsProps) {
    const { account } = props;
    const [at, setAt] = createSignal<{ chest: Chest; after: Tier | null } | null>(null);
    const [opened, setOpened] = createSignal<{ opened: Opened[]; reply: Reply } | null>(null);
    const screen = linger(at, LEAVE);

    const openAll = async (chests: readonly Chest[]): Promise<void> => {
        props.onBusy(true);

        try {
            const result = await account.openAll(chests);

            batch(() => {
                setAt(null);
                setOpened(result);
            });
            await new Promise((done) => setTimeout(done, COVERED));
        } finally {
            props.onBusy(false);
        }
    };

    const others = (chest: Chest): Chest[] =>
        account.overview().chests.filter(({ id, tier }) => id !== chest.id && tier === chest.tier);

    const close = (): void => {
        batch(() => {
            setAt(null);
            setOpened(null);
        });
        props.onDone();
    };

    createEffect(
        on(
            () => props.chests,
            (chests) => {
                const [first, second] = chests ?? [];

                if (chests && second) {
                    void openAll(chests);
                } else if (first) {
                    setAt({ chest: first, after: null });
                }
            },
        ),
    );

    return (
        <>
            <Show when={screen.shown()} keyed>
                {({ chest, after }) => (
                    <ChestScreen
                        chest={chest}
                        after={after}
                        taps={account.openings().find(({ id }) => id === chest.id)?.taps ?? 0}
                        others={others(chest).length}
                        freezes={account.overview().freezes}
                        pi={props.pi}
                        going={screen.going()}
                        onOpen={account.openChest}
                        onTapped={account.tapped}
                        onAll={() => void openAll([chest, ...others(chest)])}
                        onNext={(ended) => {
                            const [next] = others(chest);

                            if (next) {
                                setAt({ chest: next, after: ended });
                            } else {
                                close();
                            }
                        }}
                        onDone={close}
                    />
                )}
            </Show>
            <OpenedSheet result={opened()} freezes={account.overview().freezes} onClose={close} />
        </>
    );
}

/** What a half-open chest looks like by now. */
export const tierNow = (account: Pick<Account, "openChest">, chest: Chest, taps: number): Tier =>
    tierAfter(chest.tier, account.openChest(chest).roll, taps);
