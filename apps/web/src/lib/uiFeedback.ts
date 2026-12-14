import { createContext, useContext } from "solid-js";

import type { Feedback } from "./feedback";

export type UiFeedback = Pick<Feedback, "step" | "toggle" | "tab">;

/** The interface's own sounds: folds, tabs, sliders and lists. Absent outside the app, e.g. in component tests. */
export const UiFeedbackContext = createContext<UiFeedback>();

export function useUiFeedback(): UiFeedback | undefined {
    return useContext(UiFeedbackContext);
}
