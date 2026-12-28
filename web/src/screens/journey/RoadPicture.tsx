import { createEffect, onCleanup, untrack, useContext } from "solid-js";

import { Party, Wearing } from "../../ui/Rho";
import { clamp, drawRho, dress, mix, STANDING } from "../../ui/rhoRig";
import { costumeOf } from "../../ui/wearArt";
import { drawFlag, drawLand } from "./drawRoad";
import { artOf } from "./landArt";
import type { Trip } from "./lands";
import { ROADS } from "./roads";
import { TALL, Way } from "./way";

interface View {
    /** In px. */
    width: number;
    height: number;
    /** The whole road from the left edge to the flag: x and y of each point it goes through, in px. */
    road: readonly number[];
    /** How far the land is moved up under the flag, so that the start of the road is on it too. In px. */
    lift: number;
    /** How large Rho is. */
    rho: number;
}

const VIEWS = {
    /** Over the words of a card. */
    card: {
        width: 336,
        height: 200,
        road: [-24, 152, 20, 160, 74, 176, 132, 158, 150, 126, 196, 108, 240, 116, 262, 96, 282, 80],
        lift: 0,
        rho: 50,
    },
    /** The same, but lower. */
    low: {
        width: 336,
        height: 116,
        road: [-24, 101, 20, 102, 70, 100, 124, 89, 172, 75, 220, 82, 256, 74, 286, 62],
        lift: 20,
        rho: 36,
    },
} satisfies Record<string, View>;

/** Where the start is along that road, with room for Rho at the edge. */
const START = 0.14;

/** Drawn larger than it is shown, for sharp screens. */
const SHARP = 3;

/** The land, moved so that its own place for the flag is at the end of the road. */
function wayIn(trip: Trip, { width, road, lift }: View): Way {
    const [x = 0, y = 0] = road.slice(-2);
    const [u = 0, v = 0] = ROADS[trip.land.id].slice(-2).map((part) => part / 1000);
    const size = Math.max(x / u, (width - x) / (1 - u));
    const frame = { x: x - u * size, y: y - lift - v * TALL * size, size };
    const traced = road.map((part, i) =>
        i % 2 === 0 ? (1000 * (part - frame.x)) / size : (1000 * (part - frame.y)) / (TALL * size),
    );

    return new Way(trip, frame, undefined, { road: traced, made: width });
}

/** The whole way to the flag in one look, and Rho as far along it as the best run got. */
export function RoadPicture(props: { trip: Trip; best: number; view?: keyof typeof VIEWS }) {
    let canvas!: HTMLCanvasElement;
    const view: View = VIEWS[untrack(() => props.view) ?? "card"];
    const { width, height } = view;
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
        const way = wayIn(plain, view);
        const { end } = way;
        const isThere = best >= trip.goal;
        const farOf = (digits: number): number =>
            mix(START, 1, clamp((digits - trip.start) / (trip.goal - trip.start)));
        const far = farOf(best);
        const spot = way.along(far);

        c.setTransform(SHARP, 0, 0, SHARP, 0, 0);
        c.fillStyle = trip.land.sky;
        c.fillRect(0, 0, width, height);
        drawLand(c, way, art, best > trip.start ? far : 0);
        drawFlag(c, end.x, end.y + 1, 0.86, {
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
