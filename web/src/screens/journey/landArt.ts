import type { Trip } from "./lands";

const pictures = new Map<string, Promise<HTMLImageElement>>();

/** The picture of the land a road goes through. Loaded once, when it is first needed. */
export function artOf({ land }: Trip): Promise<HTMLImageElement> {
    const known = pictures.get(land.art);

    if (known) {
        return known;
    }

    const picture = new Image();
    picture.src = land.art;
    const ready = picture.decode().then(() => picture);
    pictures.set(land.art, ready);
    ready.catch(() => pictures.delete(land.art));

    return ready;
}
