import { createSignal, For, type JSX } from "solid-js";

/** Mounts its child afresh each time `restart` is called, so a run starts over with clean state. */
export default function Restartable(p: { children(restart: () => void): JSX.Element }): JSX.Element {
    const [round, setRound] = createSignal(1);
    const restart = (): void => {
        setRound((n) => n + 1);
    };

    // A new round is a new item, so For drops the old child and builds a new one.
    return <For each={[round()]}>{() => p.children(restart)}</For>;
}
