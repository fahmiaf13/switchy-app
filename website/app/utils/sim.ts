/** The app's lighting simulation (src/lib/lighting/simulation.ts), shared with the site. */
export { effectRate, hsvToRgb, isReactive, simulateMatrix } from "@switchy/lib/lighting/simulation";
export type { Hsv, Led, Press, SimParams } from "@switchy/lib/lighting/simulation";

/** "cycle_left_right" → "Cycle Left Right" (same display style as the app). */
export const titleCaseEffect = (name: string) => name.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
