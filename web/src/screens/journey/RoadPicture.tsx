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
    /** Where the flag stands. Without `x` the land is seen from edge to edge. */
    tip: { x?: number; y: number };
    /** The road is out of sight from here on: under the words, or below the picture. */
    hidden: { x: number; y: number };
    /** How large Rho is. */
    rho: number;
}

const VIEWS = {
    /** Next to the words of a row, which the road comes out from under. */
    row: { width: 214, height: 124, size: 236, tip: { x: 104, y: 57 }, hidden: { x: 78, y: 92 }, rho: 40 },
    /** Over the words of a card. */
    card: { width: 336, height: 200, size: 336, tip: { y: 78 }, hidden: { x: 336, y: 176 }, rho: 50 },
} satisfies Record<string, View>;

/** Drawn larger than it is shown, for sharp screens. */
const SHARP = 3;

/** The end of the road with its flag, and Rho as far along it as he is on the whole way. */
export function RoadPicture(props: { trip: Trip; best: number; view?: keyof typeof VIEWS }) {
    let canvas!: HTMLCanvasElement;
    const view: View = VIEWS[untrack(() => props.view) ?? "row"];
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

        // Never mirrored, so that the road always comes out from under the words.
        const plain = { ...trip, isFlipped: false };
        const { end } = new Way(plain, { x: 0, y: 0, size });
        const way = new Way(plain, { x: (tip.x ?? end.x) - end.x, y: tip.y - end.y, size });
        const isThere = best >= trip.goal;
        let first = 1;

        while (first > 0 && (way.along(first).y < hidden.y || way.along(first).x > hidden.x)) {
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
