import { createEffect, onCleanup, untrack, useContext } from "solid-js";

import { Party, Wearing } from "../../ui/Rho";
import { drawRho, dress, mix, STANDING } from "../../ui/rhoRig";
import { costumeOf } from "../../ui/wearArt";
import { drawFlag, drawLand } from "./drawRoad";
import { artOf } from "./landArt";
import type { Trip } from "./lands";
import { Way } from "./way";

interface View {
    /** In px. */
    width: number;
    height: number;
    /** How wide the whole land would be. */
    size: number;
    /** How high the flag stands. */
    tip: number;
    /** The road is out of sight from here on down. */
    hidden: number;
    /** How large Rho is. */
    rho: number;
}

const VIEWS = {
    /** Over the words of a card. */
    card: { width: 336, height: 200, size: 336, tip: 78, hidden: 176, rho: 50 },
    /** The same, with only what is right around the flag. */
    low: { width: 336, height: 116, size: 336, tip: 62, hidden: 104, rho: 36 },
} satisfies Record<string, View>;

/** Drawn larger than it is shown, for sharp screens. */
const SHARP = 3;

/** The end of the road with its flag, and Rho as far along it as he is on the whole way. */
export function RoadPicture(props: { trip: Trip; best: number; view?: keyof typeof VIEWS }) {
    let canvas!: HTMLCanvasElement;
    const view: View = VIEWS[untrack(() => props.view) ?? "card"];
    const { width, height, size, tip, hidden } = view;
    const wearing = useContext(Wearing);
    const party = useContext(Party);

    const paint = async (trip: Trip, best: number, isGone: () => boolean): Promise<void> => {
        const [art, dressed] = await Promise.all([
            artOf(trip).catch(() => null),
            dress({ ...costumeOf(wearing()), ...party() }),
        ]);
        const c = canvas.getContext("2d");

        if (!c || isGone()) {
            return;
        }

        // Never mirrored, so that it looks the same everywhere.
        const plain = { ...trip, isFlipped: false };
        const { end } = new Way(plain, { x: 0, y: 0, size });
        const way = new Way(plain, { x: 0, y: tip - end.y, size });
        const isThere = best >= trip.goal;
        let first = 1;

        while (first > 0 && way.along(first).y < hidden) {
            first -= 0.004;
        }

        const share = Math.min(1, (best - trip.start) / (trip.goal - trip.start));
        const far = mix(first, 1, Math.max(0, share));
        const spot = way.along(far);

        c.setTransform(SHARP, 0, 0, SHARP, 0, 0);
        c.fillStyle = trip.land.sky;
        c.fillRect(0, 0, width, height);
        drawLand(c, way, art, share > 0 ? far : 0);
        drawFlag(c, end.x + way.frame.x, end.y + way.frame.y + 1, 0.86, {
            tilt: 0,
            wave: 2,
            wild: 0,
            x: 0,
            y: 0,
        });
        drawRho(
            c,
            spot.x - (isThere ? 20 : 0),
            spot.y + 4,
            view.rho,
            { ...STANDING, joy: isThere ? 1 : 0 },
            dressed,
        );
    };

    createEffect(() => {
        let isGone = false;
        void paint(props.trip, props.best, () => isGone);
        onCleanup(() => {
            isGone = true;
        });
    });

    return <canvas ref={canvas} width={width * SHARP} height={height * SHARP} />;
}
