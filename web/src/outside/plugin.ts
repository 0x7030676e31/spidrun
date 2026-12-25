import { registerPlugin } from "@capacitor/core";

import { isNative } from "../lib/platform";

/** The launcher lists the first size of each. */
export const WIDGETS = {
    streak: ["wide", "square", "small"],
    level: ["square", "small"],
    goal: ["wide", "square"],
    calendar: ["wide", "square"],
    progress: ["wide", "square"],
} as const;
export type WidgetKind = keyof typeof WIDGETS;
export type WidgetSize = "wide" | "square" | "small";

/** `choice` is only for the progress widget: "pace:30". */
interface WidgetAsked {
    kind: WidgetKind;
    size: WidgetSize;
    choice?: string;
    /** In dp. */
    width: number;
    height: number;
}

/** Whether Android lets the app remind. It can still be asked for with `ask`. */
export type CanRemind = "yes" | "no" | "ask";

/** What the phone shows of the app outside of it. The other side is in `OutsidePlugin.kt`. */
export interface OutsidePlugin {
    saveFeed(what: { feed: string }): Promise<void>;
    /** PNG in base64, by the names `Pen.kt` and `Drawings.kt` have for them. */
    savePictures(what: { pictures: Record<string, string> }): Promise<void>;
    drawWidget(widget: WidgetAsked & { feed: string; dark: boolean }): Promise<{ picture: string }>;
    /** False when this home screen can't be asked. */
    addWidget(widget: WidgetAsked): Promise<{ asked: boolean }>;
    /** Where the app was opened, once. */
    askedRoute(): Promise<{ route: string | null }>;
    addListener(event: "route", hear: (at: { route: string }) => void): Promise<{ remove(): Promise<void> }>;
    canRemind(): Promise<{ can: CanRemind }>;
    askToRemind(): Promise<{ can: CanRemind }>;
    openReminderSettings(): Promise<void>;
    /** The hole for the camera in the upper edge, in dp from the left. Empty without one. */
    camera(): Promise<{ left?: number; right?: number }>;
}

const plugin: OutsidePlugin | null = isNative() ? registerPlugin<OutsidePlugin>("Outside") : null;

/** Null on the website, which has nothing outside of it. */
export const outside = (): OutsidePlugin | null => plugin;
