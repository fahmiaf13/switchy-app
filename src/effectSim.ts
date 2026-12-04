/**
 * Approximate, in-browser simulation of QMK lighting effects for the preview.
 *
 * The math follows QMK's rgb_matrix / led_matrix / rgblight animations, using
 * the same 8-bit conventions (hue 0–255, LED coordinates x 0–224 and y 0–64).
 * Random effects use deterministic pseudo-randomness instead of QMK's RNG, so
 * the preview looks like the real thing without matching it LED for LED.
 */

export type Hsv = [h: number, s: number, v: number];

/** An LED position in QMK's coordinate space (x 0–224, y 0–64). */
export interface Led {
  x: number;
  y: number;
}

export interface SimParams {
  /** Normalised effect name, e.g. "cycle_left_right" (see normaliseEffect). */
  effect: string;
  /** Effect number; 0 always means off. */
  value: number;
  hue: number;
  sat: number;
  /** Brightness 0–255. */
  val: number;
  speed: number;
}

/** A simulated key press for reactive effects. */
export interface Press {
  led: number;
  /** Time of the press in ms (same clock as `ms`). */
  at: number;
}

export type SimKind = "rgbMatrix" | "ledMatrix" | "rgbLight" | "backlight";

/** "Solid Color", "solid_color" and "SOLID-COLOR" all become "solid_color". */
export const normaliseEffect = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

// ---- 8-bit helpers (QMK lib8tion equivalents, on floats) ----------------------

const wrap8 = (n: number) => ((n % 256) + 256) % 256;
const clamp8 = (n: number) => Math.max(0, Math.min(255, n));
const scale8 = (a: number, b: number) => (a * b) / 255;
const sin8 = (t: number) => 128 + 127 * Math.sin((wrap8(t) / 256) * Math.PI * 2);
const cos8 = (t: number) => 128 + 127 * Math.cos((wrap8(t) / 256) * Math.PI * 2);
const abs8 = (n: number) => Math.abs(n);
const atan2_8 = (dy: number, dx: number) => wrap8((Math.atan2(dy, dx) / (Math.PI * 2)) * 256);

/** Deterministic pseudo-random number in [0, 1). */
function rand(...n: number[]): number {
  let h = 2166136261;
  for (const x of n) {
    h ^= Math.floor(x) + 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  }
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const CX = 112;
const CY = 32;

/** QMK's scale16by8(g_rgb_timer, speed / div) as an 8-bit time value. */
const effectTime = (ms: number, speed: number, div = 4) => wrap8((ms * (speed / div + 1)) / 256);

/** Reactive "tick" since a press: 0 → 255 over a time driven by speed. */
const reactiveTick = (elapsed: number, speed: number) => (elapsed * (speed + 1)) / 256;

// ---- RGB / LED matrix ---------------------------------------------------------

type PerLed = (led: Led, i: number, base: Hsv, time: number, speed: number) => Hsv;

const hueShift =
  (f: (dx: number, dy: number, led: Led, time: number) => number): PerLed =>
  (led, _i, [h, s, v], time) => [h + f(led.x - CX, led.y - CY, led, time), s, v];

const SIMPLE: Record<string, PerLed> = {
  solid_color: (_l, _i, b) => b,
  alphas_mods: (_l, _i, b) => b,
  gradient_up_down: (led, _i, [h, s, v], _t, speed) => [h + scale8(abs8(led.y - CY) * 3, scale8(64, speed)), s, v],
  gradient_left_right: (led, _i, [h, s, v], _t, speed) => [h + (scale8(64, speed) * led.x) / 32, s, v],
  band_sat: (led, _i, [h, s, v], t) => [h, scale8(clamp8(s - abs8(scale8(led.x, 228) + 28 - t) * 8), s), v],
  band_val: (led, _i, [h, s, v], t) => [h, s, scale8(clamp8(v - abs8(scale8(led.x, 228) + 28 - t) * 8), v)],
  band_pinwheel_sat: (led, _i, [h, s, v], t) => [h, scale8(wrap8(s - t - atan2_8(led.y - CY, led.x - CX) * 3), s), v],
  band_pinwheel_val: (led, _i, [h, s, v], t) => [h, s, scale8(wrap8(v - t - atan2_8(led.y - CY, led.x - CX) * 3), v)],
  band_spiral_sat: (led, _i, [h, s, v], t) => {
    const dx = led.x - CX;
    const dy = led.y - CY;
    return [h, scale8(wrap8(s + Math.hypot(dx, dy) - t - atan2_8(dy, dx)), s), v];
  },
  band_spiral_val: (led, _i, [h, s, v], t) => {
    const dx = led.x - CX;
    const dy = led.y - CY;
    return [h, s, scale8(wrap8(v + Math.hypot(dx, dy) - t - atan2_8(dy, dx)), v)];
  },
  cycle_all: (_l, _i, [, s, v], t) => [t, s, v],
  cycle_left_right: (led, _i, [, s, v], t) => [led.x - t, s, v],
  cycle_up_down: (led, _i, [, s, v], t) => [led.y - t, s, v],
  rainbow_moving_chevron: hueShift((_dx, dy, led, t) => abs8(dy) + (led.x - t)),
  cycle_out_in: hueShift((dx, dy, _l, t) => (3 * Math.hypot(dx, dy)) / 2 + t),
  cycle_out_in_dual: hueShift((dx, dy, _l, t) => 3 * Math.hypot(CX / 2 - abs8(dx), dy) + t),
  cycle_pinwheel: hueShift((dx, dy, _l, t) => atan2_8(dy, dx) + t),
  cycle_spiral: hueShift((dx, dy, _l, t) => Math.hypot(dx, dy) - t - atan2_8(dy, dx)),
  dual_beacon: hueShift((dx, dy, _l, t) => (dy * (cos8(t) - 128) + dx * (sin8(t) - 128)) / 128),
  rainbow_beacon: hueShift((dx, dy, _l, t) => (dy * 2 * (cos8(t) - 128) + dx * 2 * (sin8(t) - 128)) / 128),
  rainbow_pinwheels: hueShift((dx, dy, _l, t) => (dy * 3 * (cos8(t) - 128) + (56 - abs8(dx)) * 3 * (sin8(t) - 128)) / 128),
  flower_blooming: hueShift((dx, dy, _l, t) => (abs8(dy) * 3 * (cos8(t) - 128) + abs8(dx) * 3 * (sin8(t) - 128)) / 128 + t),
  hue_breathing: (_l, _i, [h, s, v], t) => [h + scale8(abs8(sin8(t) - 128) * 2, 12), s, v],
  hue_pendulum: (led, _i, [h, s, v], t) => [h + scale8(abs8(wrap8(sin8(t) + led.x) - 128) * 2, 12), s, v],
  hue_wave: (led, _i, [h, s, v], t) => [h + scale8(abs8(led.x - t), 24), s, v],
  // LED-matrix-only names
  wave_left_right: (led, _i, [h, s, v], t) => [h, s, scale8(sin8(led.x - t), v)],
  wave_up_down: (led, _i, [h, s, v], t) => [h, s, scale8(sin8(led.y * 2 - t), v)],
};

/** LED matrix effects that share math with an RGB matrix effect. */
const ALIASES: Record<string, string> = {
  solid: "solid_color",
  band: "band_val",
  band_pinwheel: "band_pinwheel_val",
  band_spiral: "band_spiral_val",
};

/** Effects whose clock runs at speed/8 in QMK. */
const SLOW = new Set(["breathing", "hue_breathing", "hue_pendulum", "hue_wave", "riverflow"]);

const REACTIVE = new Set([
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
  "typing_heatmap",
]);

export const isReactive = (effect: string) => REACTIVE.has(ALIASES[effect] ?? effect);

/** Matrix effects that pick their own colours, so the hue setting does nothing (as in QMK). */
const OWN_HUE = new Set([
  "cycle_all",
  "cycle_left_right",
  "cycle_up_down",
  "jellybean_raindrops",
  "pixel_flow",
  "pixel_rain",
  "typing_heatmap",
  "digital_rain",
]);
/** Matrix effects with no animation, so the speed setting does nothing. */
const STATIC = new Set(["solid_color", "alphas_mods"]);
/** RGB light effects with fixed colours. */
const STRIP_OWN_HUE = new Set(["christmas", "rgb_test"]);

/** Which colour/speed settings the given effect ignores. */
export function ignoredSettings(kind: SimKind, effect: string, value: number): { hue: boolean; speed: boolean } {
  if (value === 0) return { hue: false, speed: false };
  const name = ALIASES[effect] ?? effect;
  if (kind === "rgbMatrix") return { hue: OWN_HUE.has(name), speed: STATIC.has(name) };
  if (kind === "ledMatrix") return { hue: false, speed: STATIC.has(name) };
  if (kind === "rgbLight") return { hue: STRIP_OWN_HUE.has(effect), speed: false };
  return { hue: false, speed: false };
}

/** Simulates an RGB or LED matrix. Returns one HSV per LED. */
export function simulateMatrix(leds: Led[], p: SimParams, ms: number, presses: Press[], mono: boolean): Hsv[] {
  const base: Hsv = mono ? [0, 0, p.val] : [p.hue, p.sat, p.val];
  const off = (): Hsv => [0, 0, 0];
  if (p.value === 0 || p.effect === "none") return leds.map(off);

  const name = ALIASES[p.effect] ?? p.effect;
  const time = effectTime(ms, p.speed, SLOW.has(name) ? 8 : 4);
  const simple = SIMPLE[name];

  if (simple) {
    // LED matrix "cycle" effects drive brightness instead of hue.
    if (mono && name.startsWith("cycle_")) {
      return leds.map((led, i) => [0, 0, scale8(wrap8(simple(led, i, [0, 255, 255], time, p.speed)[0]), p.val)]);
    }
    return leds.map((led, i) => simple(led, i, base, time, p.speed));
  }

  switch (name) {
    case "breathing":
      return leds.map(() => [base[0], base[1], scale8(abs8(sin8(time) - 128) * 2, base[2])]);

    case "riverflow":
      return leds.map((_l, i) => {
        const t = effectTime(ms + i * 315, p.speed, 8);
        return [base[0], base[1], scale8(abs8(sin8(t) - 128) * 2, base[2])];
      });

    case "raindrops":
    case "jellybean_raindrops":
    case "pixel_rain": {
      const rate = 0.4 + (p.speed / 255) * 2.5; // colour changes per second per LED
      return leds.map((_l, i) => {
        const step = Math.floor((ms / 1000) * rate + rand(i, 1) * 7);
        const r = rand(i, step);
        if (name === "raindrops") return [base[0] + Math.floor(r * 4) * 24 - 36, base[1], base[2]];
        if (name === "pixel_rain") return r < 0.5 ? [r * 512, base[1], base[2]] : off();
        return [r * 256, 127 + rand(i, step, 2) * 128, scale8(127 + rand(i, step, 3) * 128, base[2])];
      });
    }

    case "pixel_flow": {
      const order = leds.map((_, i) => i).sort((a, b) => leds[a].x - leds[b].x || leds[a].y - leds[b].y);
      const rank = new Array<number>(leds.length);
      order.forEach((ledIdx, r) => (rank[ledIdx] = r));
      const step = Math.floor((ms / 1000) * (1 + (p.speed / 255) * 12));
      return leds.map((_l, i) => {
        const cell = step - rank[i];
        return rand(cell, 4) < 0.35 ? [rand(cell, 5) * 256, base[1], base[2]] : off();
      });
    }

    case "pixel_fractal": {
      const step = Math.floor((ms / 1000) * (1 + (p.speed / 255) * 6));
      return leds.map((led) => {
        const row = Math.round(led.y / 13);
        const col = Math.round(abs8(led.x - CX) / 15);
        return rand(row, step - col, 6) < 0.5 ? base : off();
      });
    }

    case "starlight":
    case "starlight_dual_hue":
    case "starlight_dual_sat": {
      return leds.map((_l, i) => {
        const period = (1.5 + rand(i, 8) * 2.5) / (0.3 + p.speed / 255);
        const phase = ms / 1000 / period + rand(i, 9);
        const cycle = Math.floor(phase);
        const lit = rand(i, cycle, 10) < 0.45;
        const v = lit ? scale8(Math.sin((phase - cycle) * Math.PI) * 255, base[2]) : 0;
        const alt = rand(i, cycle, 11) < 0.5;
        if (name === "starlight_dual_hue") return [base[0] + (alt ? 30 : -30), base[1], v];
        if (name === "starlight_dual_sat") return [base[0], alt ? base[1] : base[1] / 3, v];
        return [base[0], base[1], v];
      });
    }

    case "digital_rain": {
      const cols = new Map<number, number>();
      const rate = 3 + (p.speed / 255) * 12; // rows per second
      return leds.map((led) => {
        const col = Math.round(led.x / 15);
        if (!cols.has(col)) cols.set(col, rand(col, 12) * 20);
        const head = ((ms / 1000) * rate * (0.6 + rand(col, 13) * 0.8) + cols.get(col)!) % 14;
        const row = led.y / 13;
        const behind = head - row;
        if (behind < 0 || behind > 4) return off();
        return behind < 0.6 ? [85, 120, base[2]] : [85, 255, scale8(255 - behind * 60, base[2])];
      });
    }

    case "typing_heatmap":
      return leds.map((led) => {
        let heat = 0;
        for (const pr of presses) {
          const src = leds[pr.led];
          if (!src) continue;
          const d = Math.hypot(led.x - src.x, led.y - src.y);
          const fade = Math.max(0, 1 - (ms - pr.at) / 4000);
          heat += (d < 1 ? 64 : d < 40 ? 16 : 0) * fade;
        }
        heat = clamp8(heat * 2);
        return [170 - Math.min(heat, 85), base[1], scale8(Math.min(heat, 85) * 3, base[2])];
      });
  }

  if (REACTIVE.has(name)) return simulateReactive(leds, name, base, p.speed, ms, presses);

  // Unknown effect: show the base colour so the preview still reflects hue/brightness.
  return leds.map(() => base);
}

function simulateReactive(leds: Led[], name: string, base: Hsv, speed: number, ms: number, presses: Press[]): Hsv[] {
  const multi = name.includes("multi");
  const recent = multi ? presses : presses.slice(-1);

  if (name === "solid_reactive_simple" || name === "solid_reactive") {
    return leds.map((_l, i) => {
      const last = [...presses].reverse().find((pr) => pr.led === i);
      const tick = last ? Math.min(255, reactiveTick(ms - last.at, speed)) : 255;
      if (name === "solid_reactive_simple") return [base[0], base[1], scale8(255 - tick, base[2])];
      return [base[0] + Math.max(0, 130 - tick), base[1], base[2]];
    });
  }

  return leds.map((led) => {
    let h = base[0];
    let v = 0;
    for (const pr of recent) {
      const src = leds[pr.led];
      if (!src) continue;
      const dx = led.x - src.x;
      const dy = led.y - src.y;
      const dist = Math.hypot(dx, dy);
      const tick = reactiveTick(ms - pr.at, speed);
      if (name.includes("wide")) {
        v += 255 - Math.min(255, tick + dist * 5);
      } else if (name.includes("cross")) {
        const onLine = abs8(dx) < 8 || abs8(dy) < 8;
        if (onLine) v += 255 - Math.min(255, tick + dist);
      } else if (name.includes("nexus")) {
        const onLine = abs8(dx) < 8 || abs8(dy) < 8;
        const effect = tick - dist;
        if (onLine && effect >= 0 && effect < 255) {
          v += 255 - effect;
          h += dy / 4;
        }
      } else {
        // splash family: an expanding ring
        const effect = tick - dist;
        if (effect >= 0 && effect < 255) {
          v += 255 - effect;
          if (!name.startsWith("solid_")) h += effect;
        }
      }
    }
    return [h, base[1], scale8(clamp8(v), base[2])];
  });
}

// ---- RGB light (underglow strip) ---------------------------------------------

/** Simulates an RGBLIGHT strip of `count` LEDs. */
export function simulateStrip(count: number, p: SimParams, ms: number): Hsv[] {
  const base: Hsv = [p.hue, p.sat, p.val];
  const off: Hsv = [0, 0, 0];
  const all = (c: Hsv) => Array.from({ length: count }, () => c);
  if (p.value === 0 || p.effect === "off") return all(off);

  const m = /^(.*?)(?:_(\d+))?$/.exec(p.effect)!;
  const kind = m[1];
  const n = Number(m[2] ?? 1);
  const sec = ms / 1000;

  switch (kind) {
    case "static_light":
      return all(base);
    case "breathing": {
      const period = [5, 3.5, 2.2, 1.3][n - 1] ?? 3;
      const k = (Math.sin((sec / period) * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      return all([base[0], base[1], base[2] * (0.1 + 0.9 * k)]);
    }
    case "rainbow_mood": {
      const rate = [30, 60, 120][n - 1] ?? 60;
      return all([base[0] + sec * rate, base[1], base[2]]);
    }
    case "rainbow_swirl": {
      const rate = [40, 80, 160][Math.floor((n - 1) / 2)] ?? 80;
      const dir = n % 2 ? 1 : -1;
      return Array.from({ length: count }, (_, i) => [base[0] + (i * 256) / count + dir * sec * rate, base[1], base[2]]);
    }
    case "snake": {
      const rate = [6, 12, 24][Math.floor((n - 1) / 2)] ?? 12;
      const dir = n % 2 ? 1 : -1;
      const head = wrap8(dir * sec * rate) % count;
      return Array.from({ length: count }, (_, i) => {
        const d = (((head - i) * dir) % count + count) % count;
        return d < 4 ? [base[0], base[1], base[2] * (1 - d / 4)] : off;
      });
    }
    case "knight": {
      const rate = [8, 14, 22][n - 1] ?? 14;
      const span = count + 2;
      const pos = Math.abs(((sec * rate) % (span * 2)) - span) - 1;
      return Array.from({ length: count }, (_, i) => (Math.abs(i - pos) < 1.5 ? base : off));
    }
    case "christmas": {
      const flip = Math.floor(sec) % 2;
      return Array.from({ length: count }, (_, i) => [(i + flip) % 2 ? 0 : 85, 255, base[2]]);
    }
    case "static_gradient": {
      const range = [256, 128, 64, 32, 16][(n - 1) % 5] ?? 64;
      const dir = n > 5 ? -1 : 1;
      return Array.from({ length: count }, (_, i) => [base[0] + (dir * i * range) / count, base[1], base[2]]);
    }
    case "rgb_test":
      return all([[0, 85, 170][Math.floor(sec * 2) % 3], 255, base[2]]);
    case "alternating": {
      const flip = Math.floor(sec) % 2;
      return Array.from({ length: count }, (_, i) => ((i < count / 2) !== !!flip ? base : off));
    }
    case "twinkle": {
      const rate = [0.5, 1, 2, 3, 4, 6][n - 1] ?? 1;
      return Array.from({ length: count }, (_, i) => {
        const phase = sec * rate + rand(i, 20);
        const cycle = Math.floor(phase);
        const lit = rand(i, cycle, 21) < 0.5;
        return lit ? [base[0] + rand(i, cycle, 22) * 40, base[1], base[2] * Math.sin((phase - cycle) * Math.PI)] : [base[0], base[1], base[2] * 0.15];
      });
    }
  }
  return all(base);
}

// ---- Backlight ----------------------------------------------------------------

export function simulateBacklight(count: number, p: SimParams, ms: number): Hsv[] {
  // Backlight is single-colour; draw it as warm white.
  let v = p.val;
  if (p.value !== 0) v *= 0.1 + 0.9 * ((Math.sin((ms / 1000) * 1.6 - Math.PI / 2) + 1) / 2);
  return Array.from({ length: count }, () => [28, 40, v]);
}

// ---- Colour conversion ----------------------------------------------------------

/** QMK-style HSV (all 0–255) to an [r, g, b] tuple (0–255). */
export function hsvToRgb([h, s, v]: Hsv): [number, number, number] {
  const hh = (wrap8(h) / 256) * 6;
  const ss = clamp8(s) / 255;
  const vv = clamp8(v) / 255;
  const i = Math.floor(hh);
  const f = hh - i;
  const p = vv * (1 - ss);
  const q = vv * (1 - ss * f);
  const t = vv * (1 - ss * (1 - f));
  const [r, g, b] = [
    [vv, t, p],
    [q, vv, p],
    [p, vv, t],
    [p, q, vv],
    [t, p, vv],
    [vv, p, q],
  ][i % 6];
  return [r * 255, g * 255, b * 255];
}
