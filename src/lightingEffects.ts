/**
 * Effect names for the QMK lighting channels.
 *
 * QMK numbers effects only among those compiled into the firmware, so these
 * built-in lists are exact only when every effect is enabled. A keyboard's
 * definition (menus) takes priority because it matches its firmware.
 * Value 0 means "off" in the protocol.
 */

export interface EffectOption {
  label: string;
  value: number;
}

/** Order of quantum/rgb_matrix/animations/rgb_matrix_effects.inc */
const RGB_MATRIX = [
  "none",
  "solid_color",
  "alphas_mods",
  "gradient_up_down",
  "gradient_left_right",
  "breathing",
  "band_sat",
  "band_val",
  "band_pinwheel_sat",
  "band_pinwheel_val",
  "band_spiral_sat",
  "band_spiral_val",
  "cycle_all",
  "cycle_left_right",
  "cycle_up_down",
  "rainbow_moving_chevron",
  "cycle_out_in",
  "cycle_out_in_dual",
  "cycle_pinwheel",
  "cycle_spiral",
  "dual_beacon",
  "rainbow_beacon",
  "rainbow_pinwheels",
  "flower_blooming",
  "raindrops",
  "jellybean_raindrops",
  "hue_breathing",
  "hue_pendulum",
  "hue_wave",
  "pixel_fractal",
  "pixel_flow",
  "pixel_rain",
  "typing_heatmap",
  "digital_rain",
  "solid_reactive_simple",
  "solid_reactive",
  "solid_reactive_wide",
  "solid_reactive_multiwide",
  "solid_reactive_cross",
  "solid_reactive_multicross",
  "solid_reactive_nexus",
  "solid_reactive_multinexus",
  "splash",
  "multisplash",
  "solid_splash",
  "solid_multisplash",
  "starlight",
  "starlight_dual_hue",
  "starlight_dual_sat",
  "riverflow",
];

/** RGBLIGHT_MODE_* numbering (all animations enabled). */
const RGBLIGHT = [
  "off",
  "static_light",
  ...[1, 2, 3, 4].map((n) => `breathing_${n}`),
  ...[1, 2, 3].map((n) => `rainbow_mood_${n}`),
  ...[1, 2, 3, 4, 5, 6].map((n) => `rainbow_swirl_${n}`),
  ...[1, 2, 3, 4, 5, 6].map((n) => `snake_${n}`),
  ...[1, 2, 3].map((n) => `knight_${n}`),
  "christmas",
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `static_gradient_${n}`),
  "rgb_test",
  "alternating",
  ...[1, 2, 3, 4, 5, 6].map((n) => `twinkle_${n}`),
];

const ACRONYMS = new Set(["rgb", "led", "hsv"]);

/** "solid_reactive_simple" / "solid reactive simple" → "Solid Reactive Simple". */
export const titleCase = (name: string) =>
  name
    .trim()
    .split(/[\s_]+/)
    .filter(Boolean)
    .map((w) => (ACRONYMS.has(w.toLowerCase()) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");

const toOptions = (names: string[]): EffectOption[] => names.map((label, value) => ({ label: titleCase(label), value }));

export const BUILTIN_EFFECTS: Record<number, EffectOption[]> = {
  3: toOptions(RGB_MATRIX),
  2: toOptions(RGBLIGHT),
};

/**
 * Looks through a v3 keyboard definition's `menus` for the effect dropdown of a
 * channel: a control whose content is [id, channel, 2] and that has options.
 * Options are either strings (value = index) or [label, value] pairs.
 */
export function effectsFromMenus(menus: unknown, channel: number): EffectOption[] | null {
  const stack: unknown[] = [menus];
  while (stack.length) {
    const node = stack.pop();
    if (Array.isArray(node)) {
      stack.push(...node);
      continue;
    }
    if (!node || typeof node !== "object") continue;
    const n = node as { content?: unknown; options?: unknown };
    const c = n.content;
    if (Array.isArray(c) && c.length >= 3 && c[1] === channel && c[2] === 2 && Array.isArray(n.options)) {
      const opts = n.options
        .map((o, i): EffectOption | null => {
          if (typeof o === "string") return { label: titleCase(o), value: i };
          if (Array.isArray(o) && typeof o[0] === "string" && typeof o[1] === "number") return { label: titleCase(o[0]), value: o[1] };
          return null;
        })
        .filter((o): o is EffectOption => o !== null);
      if (opts.length) return opts;
    }
    if (Array.isArray(c)) stack.push(c);
  }
  return null;
}
