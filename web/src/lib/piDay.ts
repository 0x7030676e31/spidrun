import type { DayKey } from "@spidrun/core";

/** For the one day a year when everything about pi dresses up, in the order of the rainbow over Rho. */
export const PARTY_INKS = ["#ffc21a", "#ff6469", "#49c0f8", "#a560ff", "#58cc02"] as const;

/** For the dev tools, on any other day. */
export const pretend = { isOn: false };

/** 14 March, written 3.14 in some places. */
export const isPiDay = (day: DayKey): boolean => day.endsWith("-03-14") || (__DEV_UI__ && pretend.isOn);
