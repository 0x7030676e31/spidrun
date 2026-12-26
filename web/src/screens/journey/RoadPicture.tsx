import { createEffect, onCleanup, useContext } from "solid-js";

import { Party, Wearing } from "../../ui/Rho";
import { drawRho, dress, mix, STANDING } from "../../ui/rhoRig";
import { costumeOf } from "../../ui/wearArt";
import { drawFlag, drawLand } from "./drawRoad";
import { artOf } from "./landArt";
import type { Trip } from "./lands";
import { Way } from "./way";

/** In px. The flag stands at `TIP`. */
const [WIDTH, HEIGHT, SIZE] = [214, 124, 236];
const TIP = { x: 104, y: 57 };
/** Drawn larger than it is shown, for sharp screens. */
const SHARP = 3;

/** The end of the road with its flag, and Rho as far along it as he is on the whole way. */
export function RoadPicture(props: { trip: Trip; best: number }) {
    let canvas!: HTMLCanvasElement;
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
        const { end } = new Way(plain, { x: 0, y: 0, size: SIZE });
        const way = new Way(plain, { x: TIP.x - end.x, y: TIP.y - end.y, size: SIZE });
        const isThere = best >= trip.goal;
        let first = 1;

        while (first > 0 && (way.along(first).y < 92 || way.along(first).x > 78)) {
            first -= 0.004;
        }

        const share = Math.min(1, (best - trip.start) / (trip.goal - trip.start));
        const far = mix(first, 1, Math.max(0, share));
        const spot = way.along(far);

        c.setTransform(SHARP, 0, 0, SHARP, 0, 0);
        c.fillStyle = trip.land.sky;
        c.fillRect(0, 0, WIDTH, HEIGHT);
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
            40,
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

    return <canvas ref={canvas} width={WIDTH * SHARP} height={HEIGHT * SHARP} />;
}
