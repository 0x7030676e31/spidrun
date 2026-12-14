import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

import Rho, { RHO_MOODS } from "../src/components/Rho/Rho";

afterEach(cleanup);

describe("Rho", () => {
    it.each(RHO_MOODS)("draws the %s mood as decoration", (mood) => {
        const { container } = render(() => <Rho mood={mood} size={64} />);
        const svg = container.querySelector("svg");

        expect(svg?.getAttribute("data-mood")).toBe(mood);
        expect(svg?.getAttribute("aria-hidden")).toBe("true");
        expect(svg?.getAttribute("width")).toBe("64");
    });

    it("gives the runner a lean and keeps the motion marks behind him", () => {
        const { container } = render(() => <Rho mood="running" size={40} />);
        const svg = container.querySelector("svg");
        const motion = svg?.querySelector("[data-rho-motion]");
        const pose = svg?.querySelector("[data-rho-pose]");

        expect(pose?.getAttribute("transform")).toContain("rotate");
        expect(motion?.nextElementSibling).toBe(pose);
        expect(svg?.querySelector("[data-rho-band-knot]")).toBeTruthy();
    });

    it("clips each pi glyph to its own headband", () => {
        const { container } = render(() => (
            <>
                <Rho mood="worried" size={40} />
                <Rho mood="angry" size={40} />
            </>
        ));
        const glyphs = [...container.querySelectorAll("[data-rho-pi]")];
        const clips = [...container.querySelectorAll("clipPath")];

        expect(glyphs).toHaveLength(2);
        expect(clips[0]?.id).not.toBe(clips[1]?.id);
        expect(glyphs.map((glyph) => glyph.getAttribute("clip-path"))).toEqual(
            clips.map((clip) => `url(#${clip.id})`),
        );
    });

    it("throws confetti only when celebrating", () => {
        const cheer = render(() => <Rho mood="cheer" size={64} />);

        expect(cheer.container.querySelector("[data-rho-confetti]")).not.toBeNull();

        cleanup();
        const happy = render(() => <Rho mood="happy" size={64} />);

        expect(happy.container.querySelector("[data-rho-confetti]")).toBeNull();
    });
});
