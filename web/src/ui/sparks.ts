import { isCalm } from "../lib/motion";
import { between } from "../lib/random";

const COUNT = 12;

/** Small stars that fly off `el` in every direction. */
export function sparks(el: HTMLElement, color: string): void {
    if (isCalm()) {
        return;
    }

    const reach = el.offsetWidth / 2;

    for (let i = 0; i < COUNT; i++) {
        const angle = ((i + between(0, 0.8)) / COUNT) * 2 * Math.PI;
        const far = reach * between(1.2, 1.9);
        const size = between(8, 14);
        const star = document.createElement("i");
        const at = (distance: number, scale: number): string =>
            `translate(-50%, -50%) translate(${(distance * Math.cos(angle)).toFixed(1)}px, ${(distance * Math.sin(angle)).toFixed(1)}px) scale(${scale})`;

        star.setAttribute("aria-hidden", "true");
        star.style.cssText = `position:absolute;top:44%;left:50%;width:${size}px;height:${size}px;background:${i % 3 === 0 ? "#fff" : color};clip-path:polygon(50% 0,64% 36%,100% 50%,64% 64%,50% 100%,36% 64%,0 50%,36% 36%);pointer-events:none`;
        el.append(star);
        star.animate(
            [
                { transform: at(reach * 0.5, 0.4), opacity: 1 },
                { transform: at(far * 0.85, 1), opacity: 1, offset: 0.45 },
                { transform: at(far, 0.2), opacity: 0 },
            ],
            { duration: between(520, 780), easing: "cubic-bezier(0.15, 0.7, 0.4, 1)", fill: "forwards" },
        ).onfinish = () => star.remove();
    }
}
