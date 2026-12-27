export interface Point {
    x: number;
    y: number;
}

/** So many points along a closed SVG path, evenly apart. */
export function pointsOn(path: string, many: number): Point[] {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
    el.setAttribute("d", path);
    const length = el.getTotalLength();

    return Array.from({ length: many }, (_, i) => {
        const { x, y } = el.getPointAtLength((length * i) / many);

        return { x, y };
    });
}
