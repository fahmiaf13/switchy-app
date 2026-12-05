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

// ---- Animation clocks --------------------------------------------------------------
// QMK effects derive an 8-bit `time` from the timer (ms) and the speed setting,
// through one of a few "runners" (quantum/rgb_matrix/animations/runners/*.h):
//   time = scale16by8(g_rgb_timer, k) = g_rgb_timer * k / 256, wrapping at 256
// with a different k per runner. Getting k right is what makes the preview move
// as fast as the keyboard.

type Clock = "i" | "dxdy" | "sincos" | "bloom";

const CLOCK_K: Record<Clock, (speed: number) => number> = {
  i: (s) => Math.floor(s / 4) + 1, // effect_runner_i: qadd8(speed / 4, 1)
  dxdy: (s) => Math.floor(s / 2), // effect_runner_dx_dy(_dist): speed / 2
  sincos: (s) => Math.floor(s / 4), // effect_runner_sin_cos_i: speed / 4
  bloom: (s) => Math.floor(s / 10) + 1, // flower_blooming: qadd8(speed / 10, 1)
};

/** The 8-bit animation time QMK computes for `clock` at `ms`. */
export const qmkTime = (clock: Clock, ms: number, speed: number) => wrap8((ms * CLOCK_K[clock](speed)) / 256);

/** Reactive "tick" since a press (effect_runner_reactive): grows by (speed + 1) / 256 per ms. */
const reactiveTick = (elapsed: number, speed: number) => (elapsed * (speed + 1)) / 256;

/** QMK renders at most once per RGB_MATRIX_LED_FLUSH_LIMIT (16 ms); frame-counted effects depend on it. */
const FRAME_MS = 16;

// ---- RGB / LED matrix ---------------------------------------------------------

type PerLed = (led: Led, base: Hsv, time: number, speed: number) => Hsv;
interface Simple {
  clock: Clock;
  fn: PerLed;
}

const dxy = (led: Led) => [led.x - CX, led.y - CY] as const;

/** Effects that only depend on the LED position, the time and the settings. */
const SIMPLE: Record<string, Simple> = {
  solid_color: { clock: "i", fn: (_l, b) => b },
  // gradient_* and alphas_mods: static; speed sets the hue spread / modifier hue (handled below for mods).
  gradient_up_down: { clock: "i", fn: (led, [h, s, v], _t, speed) => [h + scale8(64, speed) * Math.floor(led.y / 16), s, v] },
  gradient_left_right: { clock: "i", fn: (led, [h, s, v], _t, speed) => [h + (scale8(64, speed) * led.x) / 32, s, v] },
  // colorband_*
  band_sat: { clock: "i", fn: (led, [h, s, v], t) => [h, scale8(clamp8(s - abs8(scale8(led.x, 228) + 28 - t) * 8), s), v] },
  band_val: { clock: "i", fn: (led, [h, s, v], t) => [h, s, scale8(clamp8(v - abs8(scale8(led.x, 228) + 28 - t) * 8), v)] },
  band_pinwheel_sat: {
    clock: "dxdy",
    fn: (led, [h, s, v], t) => [h, scale8(wrap8(s - t - atan2_8(led.y - CY, led.x - CX) * 3), s), v],
  },
  band_pinwheel_val: {
    clock: "dxdy",
    fn: (led, [h, s, v], t) => [h, s, scale8(wrap8(v - t - atan2_8(led.y - CY, led.x - CX) * 3), v)],
  },
  band_spiral_sat: {
    clock: "dxdy",
    fn: (led, [h, s, v], t) => {
      const [dx, dy] = dxy(led);
      return [h, scale8(wrap8(s + Math.hypot(dx, dy) - t - atan2_8(dy, dx)), s), v];
    },
  },
  band_spiral_val: {
    clock: "dxdy",
    fn: (led, [h, s, v], t) => {
      const [dx, dy] = dxy(led);
      return [h, s, scale8(wrap8(v + Math.hypot(dx, dy) - t - atan2_8(dy, dx)), v)];
    },
  },
  // cycle_* set the hue outright (the colour setting is ignored)
  cycle_all: { clock: "i", fn: (_l, [, s, v], t) => [t, s, v] },
  cycle_left_right: { clock: "i", fn: (led, [, s, v], t) => [led.x - t, s, v] },
  cycle_up_down: { clock: "i", fn: (led, [, s, v], t) => [led.y - t, s, v] },
  rainbow_moving_chevron: { clock: "i", fn: (led, [h, s, v], t) => [h + abs8(led.y - CY) + (led.x - t), s, v] },
  cycle_out_in: { clock: "dxdy", fn: (led, [, s, v], t) => [(3 * Math.hypot(...dxy(led))) / 2 + t, s, v] },
  cycle_out_in_dual: {
    clock: "dxdy",
    fn: (led, [, s, v], t) => {
      const [dx, dy] = dxy(led);
      return [3 * Math.hypot(CX / 2 - abs8(dx), dy) + t, s, v];
    },
  },
  cycle_pinwheel: { clock: "dxdy", fn: (led, [, s, v], t) => [atan2_8(led.y - CY, led.x - CX) + t, s, v] },
  cycle_spiral: {
    clock: "dxdy",
    fn: (led, [, s, v], t) => {
      const [dx, dy] = dxy(led);
      return [Math.hypot(dx, dy) - t - atan2_8(dy, dx), s, v];
    },
  },
  // sin/cos beacons add to the colour setting
  dual_beacon: {
    clock: "sincos",
    fn: (led, [h, s, v], t) => {
      const [dx, dy] = dxy(led);
      return [h + (dy * (cos8(t) - 128) + dx * (sin8(t) - 128)) / 128, s, v];
    },
  },
  rainbow_beacon: {
    clock: "sincos",
    fn: (led, [h, s, v], t) => {
      const [dx, dy] = dxy(led);
      return [h + (dy * 2 * (cos8(t) - 128) + dx * 2 * (sin8(t) - 128)) / 128, s, v];
    },
  },
  rainbow_pinwheels: {
    clock: "sincos",
    fn: (led, [h, s, v], t) => {
      const [dx, dy] = dxy(led);
      return [h + (dy * 3 * (cos8(t) - 128) + (56 - abs8(dx)) * 3 * (sin8(t) - 128)) / 128, s, v];
    },
  },
  flower_blooming: {
    clock: "bloom",
    fn: (led, [, s, v], t) => [led.x * 3 - led.y * 3 + (led.y > CY ? t : -t), s, v],
  },
  // breathing variants sample sin8(time / 2): one pulse per 256 time units
  breathing: { clock: "i", fn: (_l, [h, s, v], t) => [h, s, scale8(abs8(sin8(t / 2) - 128) * 2, v)] },
  hue_breathing: { clock: "i", fn: (_l, [h, s, v], t) => [h + scale8(abs8(sin8(t / 2) - 128) * 2, 12), s, v] },
  hue_pendulum: { clock: "i", fn: (led, [h, s, v], t) => [h + scale8(abs8(wrap8(sin8(t) + led.x) - 128) * 2, 12), s, v] },
  hue_wave: { clock: "i", fn: (led, [h, s, v], t) => [h + scale8(abs8(led.x - t), 24), s, v] },
  // LED-matrix-only names
  wave_left_right: { clock: "i", fn: (led, [h, s, v], t) => [h, s, scale8(sin8(led.x - t), v)] },
  wave_up_down: { clock: "i", fn: (led, [h, s, v], t) => [h, s, scale8(sin8(led.y * 2 - t), v)] },
};

/** LED matrix effects that share math with an RGB matrix effect. */
const ALIASES: Record<string, string> = {
  solid: "solid_color",
  band: "band_val",
  band_pinwheel: "band_pinwheel_val",
  band_spiral: "band_spiral_val",
};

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
  "cycle_out_in",
  "cycle_out_in_dual",
  "cycle_pinwheel",
  "cycle_spiral",
  "flower_blooming",
  "jellybean_raindrops",
  "pixel_flow",
  "pixel_rain",
  "typing_heatmap",
  "digital_rain",
]);
/**
 * How fast an effect's animation clock runs at `speed`, relative to the timer:
 * the effect's timing only depends on ms × rate. The preview accumulates
 * ms × rate frame by frame so that moving the speed slider changes the pace
 * without the animation jumping to another phase. null = the effect runs in
 * real time (speed not used, or it follows key presses).
 */
export function effectRate(effect: string, speed: number): number | null {
  const name = ALIASES[effect] ?? effect;
  const simple = SIMPLE[name];
  if (simple) return CLOCK_K[simple.clock](speed);
  switch (name) {
    case "riverflow":
      return Math.floor(speed / 8);
    case "raindrops":
    case "jellybean_raindrops":
      return speed + 16;
    case "starlight":
    case "starlight_dual_hue":
    case "starlight_dual_sat":
      return speed + 5;
    case "pixel_rain":
      return 1 / Math.max(16, 2048 - 7 * speed);
    case "pixel_flow":
    case "pixel_fractal":
      return Math.floor((speed + 16) / 16);
  }
  return null;
}

/** Matrix effects whose QMK code never reads the speed setting. */
const NO_SPEED = new Set(["solid_color", "digital_rain", "typing_heatmap"]);
/** RGB light effects with fixed colours. */
const STRIP_OWN_HUE = new Set(["christmas", "rgb_test"]);

/** Which colour/speed settings the given effect ignores. */
export function ignoredSettings(kind: SimKind, effect: string, value: number): { hue: boolean; speed: boolean } {
  if (value === 0) return { hue: false, speed: false };
  const name = ALIASES[effect] ?? effect;
  if (kind === "rgbMatrix") return { hue: OWN_HUE.has(name), speed: NO_SPEED.has(name) };
  if (kind === "ledMatrix") return { hue: false, speed: NO_SPEED.has(name) };
  if (kind === "rgbLight") return { hue: STRIP_OWN_HUE.has(effect), speed: false };
  return { hue: false, speed: false };
}

// ---- "One random LED changes every T ms" effects ------------------------------------
// raindrops, jellybean_raindrops, pixel_rain and starlight* set one random LED
// per trigger and leave the others as they were. To stay stateless we replay the
// recent triggers backwards and give each LED the colour of its latest one.

const MAX_REPLAY = 1500;

/** Starlight brightness advance per trigger at QMK's default speed (127): interval × (speed / 8) / 256. */
const STARLIGHT_STEP = (((5 * 256) / (127 + 5)) * Math.floor(127 / 8)) / 256;

/** For each LED, the index of the trigger that last set it (-1 = none yet). */
function lastTriggers(count: number, ms: number, interval: number, salt: number): number[] {
  const last = new Array<number>(count).fill(-1);
  let left = count;
  const now = Math.floor(ms / interval);
  for (let k = now; k >= 0 && k > now - MAX_REPLAY && left > 0; k--) {
    const led = Math.floor(rand(k, salt) * count);
    if (last[led] === -1) {
      last[led] = k;
      left--;
    }
  }
  return last;
}

/** Hsv from QMK's random8() / random8_min_max(127, 255) picks, seeded deterministically. */
const randomHue = (...seed: number[]) => rand(...seed, 1) * 256;
const randomSat = (...seed: number[]) => 127 + rand(...seed, 2) * 128;

export interface MatrixExtras {
  /** LED_FLAG_MODIFIER per LED, for Alphas Mods. */
  modifiers?: boolean[];
}

/** Simulates an RGB or LED matrix. Returns one HSV per LED. */
export function simulateMatrix(
  leds: Led[],
  p: SimParams,
  ms: number,
  presses: Press[],
  mono: boolean,
  extras: MatrixExtras = {},
): Hsv[] {
  const base: Hsv = mono ? [0, 0, p.val] : [p.hue, p.sat, p.val];
  const off = (): Hsv => [0, 0, 0];
  if (p.value === 0 || p.effect === "none") return leds.map(off);

  const name = ALIASES[p.effect] ?? p.effect;
  const simple = SIMPLE[name];

  if (simple) {
    const time = qmkTime(simple.clock, ms, p.speed);
    // LED matrix "cycle" effects drive brightness instead of hue.
    if (mono && name.startsWith("cycle_")) {
      return leds.map((led) => [0, 0, scale8(wrap8(simple.fn(led, [0, 255, 255], time, p.speed)[0]), p.val)]);
    }
    return leds.map((led) => simple.fn(led, base, time, p.speed));
  }

  const n = leds.length;
  switch (name) {
    case "alphas_mods": {
      // Modifier LEDs get the colour setting's hue + speed; the rest the plain colour.
      const mods = extras.modifiers ?? [];
      return leds.map((_l, i) => (mods[i] ? [base[0] + p.speed, base[1], base[2]] : base));
    }

    case "riverflow":
      // Own clock: speed / 8 with a 315 ms phase offset per LED.
      return leds.map((_l, i) => {
        const t = wrap8(((ms + i * 315) * Math.floor(p.speed / 8)) / 256);
        return [base[0], base[1], scale8(abs8(sin8(t) - 128) * 2, base[2])];
      });

    case "raindrops": {
      // Trigger: scale16by8(timer, qadd8(speed, 16)) % 10 == 0; hue steps of -32 × 0..2.
      const last = lastTriggers(n, ms, (10 * 256) / (p.speed + 16), 101);
      return last.map((k, i) => [base[0] - 32 * Math.floor(rand(k < 0 ? -1 - i : k, 102) * 3), base[1], base[2]]);
    }

    case "jellybean_raindrops": {
      const last = lastTriggers(n, ms, (5 * 256) / (p.speed + 16), 111);
      return last.map((k, i) => {
        const seed = k < 0 ? -1 - i : k;
        return [randomHue(seed, 112), randomSat(seed, 112), base[2]];
      });
    }

    case "pixel_rain": {
      // A random pixel every 2048 - 7 × speed ms: half black, half a random colour.
      const last = lastTriggers(n, ms, Math.max(16, 2048 - 7 * p.speed), 121);
      return last.map((k) => (k < 0 || rand(k, 122) < 0.5 ? off() : [randomHue(k, 123), randomSat(k, 123), base[2]]));
    }

    case "starlight":
    case "starlight_dual_hue":
    case "starlight_dual_sat": {
      // Trigger: scale16by8(timer, qadd8(speed, 5)) % 5 == 0. The LED gets the
      // breathing brightness of that moment and keeps it. That brightness is
      // stepped per trigger at a fixed pace (QMK's pace at the default speed),
      // so lit stars don't all change when the speed slider moves; on the
      // keyboard they keep their value too.
      const interval = (5 * 256) / (p.speed + 5);
      const last = lastTriggers(n, ms, interval, 131);
      return last.map((k) => {
        const t = wrap8(Math.max(0, k) * STARLIGHT_STEP);
        const v = scale8(abs8(sin8(t) - 128) * 2, base[2]);
        const extra = Math.floor(rand(k, 132) * 31); // random8_max(31)
        if (name === "starlight_dual_hue") return [base[0] + extra, base[1], v];
        if (name === "starlight_dual_sat") return [base[0], wrap8(base[1] + extra), v];
        return [base[0], base[1], v];
      });
    }

    case "pixel_flow": {
      // Every 3000 / ((speed + 16) / 16) ms a new pixel enters at LED 0 and the rest shift along.
      const step = Math.floor(ms / (3000 / Math.floor((p.speed + 16) / 16)));
      return leds.map((_l, i) => {
        const cell = step - i;
        if (cell < 0 || rand(cell, 141) < 0.5) return off();
        return [randomHue(cell, 142), 127 + rand(cell, 143) * 127, base[2]];
      });
    }

    case "pixel_fractal": {
      // Same interval; each row's middle gets a new pixel (on 1 in 4) and the rows spread outwards.
      const step = Math.floor(ms / (3000 / Math.floor((p.speed + 16) / 16)));
      return leds.map((led) => {
        const row = Math.round(led.y / 16);
        const col = Math.round(abs8(led.x - CX) / 16);
        return rand(row, step - col, 151) < 0.25 ? base : off();
      });
    }

    case "digital_rain":
      return digitalRain(leds, base[2], ms);

    case "typing_heatmap":
      return typingHeatmap(leds, base, ms, presses);
  }

  if (REACTIVE.has(name)) return simulateReactive(leds, name, base, p.speed, ms, presses);

  // Unknown effect: show the base colour so the preview still reflects hue/brightness.
  return leds.map(() => base);
}

/**
 * digital_rain ignores speed: drops move one row every 29 frames, new drops start
 * at the top with chance 1/24 per column, and the trail fades by one step every
 * 255 / brightness frames.
 */
function digitalRain(leds: Led[], max: number, ms: number): Hsv[] {
  const stepMs = 29 * FRAME_MS;
  const now = Math.floor(ms / stepMs);
  const fadeMsPerUnit = Math.max(1, Math.floor(255 / Math.max(1, max))) * FRAME_MS;
  const fadeSteps = Math.ceil((max * fadeMsPerUnit) / stepMs) + 1;
  const pureGreen = (max * 3) / 4;
  return leds.map((led) => {
    const row = Math.round(led.y / 16);
    const col = Math.round(led.x / 15);
    for (let back = 0; back <= fadeSteps; back++) {
      const spawn = now - row - back;
      if (spawn < 0) break;
      if (rand(col, spawn, 161) >= 1 / 24) continue;
      // The head reached this row at step spawn + row.
      const v =
        back === 0 ? max : Math.max(0, max - 1 - (ms - (spawn + row + 1) * stepMs) / fadeMsPerUnit);
      // Above 3/4 brightness QMK adds white to the green.
      const s = v > pureGreen ? clamp8(255 - ((v - pureGreen) / (max - pureGreen || 1)) * 200) : 255;
      return [85, s, v] as Hsv;
    }
    return [0, 0, 0] as Hsv;
  });
}

/** typing_heatmap: +32 on the pressed key, (40 - distance) on keys nearby, cooling by 1 every 25 ms. */
function typingHeatmap(leds: Led[], [, s, v]: Hsv, ms: number, presses: Press[]): Hsv[] {
  const sorted = [...presses].sort((a, b) => a.at - b.at);
  return leds.map((led) => {
    let heat = 0;
    let t = sorted.length ? sorted[0].at : ms;
    for (const pr of sorted) {
      const src = leds[pr.led];
      if (!src || pr.at > ms) continue;
      heat = Math.max(0, heat - (pr.at - t) / 25);
      t = pr.at;
      const dist = Math.hypot(led.x - src.x, led.y - src.y);
      const amount = dist < 0.5 ? 32 : Math.min(32, Math.max(0, 40 - dist));
      heat = clamp8(heat + amount);
    }
    heat = Math.max(0, heat - (ms - t) / 25);
    return [170 - Math.max(0, heat - 85), s, scale8(Math.min(heat, 85) * 3, v)];
  });
}

function simulateReactive(leds: Led[], name: string, base: Hsv, speed: number, ms: number, presses: Press[]): Hsv[] {
  const multi = name.includes("multi");
  const recent = multi ? presses : presses.slice(-1);

  if (name === "solid_reactive_simple" || name === "solid_reactive") {
    return leds.map((_l, i) => {
      const last = [...presses].reverse().find((pr) => pr.led === i);
      const offset = last ? Math.min(255, reactiveTick(ms - last.at, speed)) : 255;
      if (name === "solid_reactive_simple") return [base[0], base[1], scale8(255 - offset, base[2])];
      return [base[0] + scale8(255 - offset, 64), base[1], base[2]];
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
      // In QMK `effect` is unsigned: a negative value wraps to "> 255" and so counts as 255.
      const clampEffect = (e: number) => (e < 0 || e > 255 ? 255 : e);
      if (name.includes("wide")) {
        v += 255 - clampEffect(tick + dist * 5);
      } else if (name.includes("cross")) {
        const ax = Math.min(255, abs8(dx) * 16);
        const ay = Math.min(255, abs8(dy) * 16);
        v += 255 - clampEffect(tick + dist + Math.min(ax, ay));
      } else if (name.includes("nexus")) {
        let effect = clampEffect(tick - dist);
        if (dist > 72) effect = 255;
        if (abs8(dx) > 8 && abs8(dy) > 8) effect = 255;
        if (effect < 255) h = base[0] + dy / 4;
        v += 255 - effect;
      } else {
        // splash family: an expanding ring
        const effect = clampEffect(tick - dist);
        if (!name.startsWith("solid_")) h += effect;
        v += 255 - effect;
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
