import { describe, expect, it } from "vitest";
import {
  hsvToRgb,
  ignoredSettings,
  isReactive,
  normaliseEffect,
  effectRate,
  qmkTime,
  simulateMatrix,
  simulateStrip,
} from "@/lib/lighting/simulation";
import { BUILTIN_EFFECTS, effectsFromMenus, titleCase } from "@/lib/lighting/effects";

const LEDS = Array.from({ length: 60 }, (_, i) => ({ x: (i % 15) * 16, y: Math.floor(i / 15) * 16 }));
const params = (effect: string, value = 1) => ({ effect, value, hue: 10, sat: 237, val: 255, speed: 128 });

describe("effect names", () => {
  it("normalises names from definitions and built-in lists alike", () => {
    expect(normaliseEffect("Solid Color")).toBe("solid_color");
    expect(normaliseEffect("Cycle Out-In Dual")).toBe("cycle_out_in_dual");
    expect(normaliseEffect("riverflow")).toBe("riverflow");
  });

  it("title-cases effect names for display", () => {
    expect(titleCase("solid_reactive_simple")).toBe("Solid Reactive Simple");
    expect(titleCase("rgb_test")).toBe("RGB Test");
    expect(titleCase("riverflow")).toBe("Riverflow");
  });

  it("reads effect lists from definition menus", () => {
    const menus = [{ content: [{ content: ["id_qmk_rgb_matrix_effect", 3, 2], options: [["none", 0], ["riverflow", 45]] }] }];
    expect(effectsFromMenus(menus, 3)).toEqual([
      { label: "None", value: 0 },
      { label: "Riverflow", value: 45 },
    ]);
    expect(effectsFromMenus(menus, 2)).toBeNull();
  });
});

describe("hsvToRgb", () => {
  it("converts QMK HSV to RGB", () => {
    expect(hsvToRgb([0, 255, 255])).toEqual([255, 0, 0]);
    expect(hsvToRgb([0, 0, 255])).toEqual([255, 255, 255]);
    expect(hsvToRgb([0, 255, 0])).toEqual([0, 0, 0]);
    const [r, g, b] = hsvToRgb([85, 255, 255]);
    expect(g).toBe(255);
    expect(r).toBeLessThan(5);
    expect(b).toBe(0);
  });
});

describe("simulation", () => {
  it("is dark when the effect is off", () => {
    expect(simulateMatrix(LEDS, params("solid_color", 0), 1000, [], false).every(([, , v]) => v === 0)).toBe(true);
  });

  it("shows the base colour for Solid Color", () => {
    expect(simulateMatrix(LEDS, params("solid_color"), 1000, [], false)[7]).toEqual([10, 237, 255]);
  });

  it("produces finite colours for every built-in effect", () => {
    for (const [channel, list] of Object.entries(BUILTIN_EFFECTS)) {
      for (const o of list) {
        const p = params(normaliseEffect(o.label), o.value);
        for (const ms of [0, 777, 60_000]) {
          const out = channel === "3" ? simulateMatrix(LEDS, p, ms, [{ led: 3, at: ms - 100 }], false) : simulateStrip(14, p, ms);
          for (const c of out) expect(hsvToRgb(c).every(Number.isFinite), `${o.label} @${ms}`).toBe(true);
        }
      }
    }
  });

  it("knows which effects react to typing or ignore settings", () => {
    expect(isReactive("splash")).toBe(true);
    expect(isReactive("cycle_all")).toBe(false);
    expect(ignoredSettings("rgbMatrix", "cycle_all", 12)).toEqual({ hue: true, speed: false });
    expect(ignoredSettings("rgbMatrix", "solid_color", 1)).toEqual({ hue: false, speed: true });
    expect(ignoredSettings("rgbMatrix", "digital_rain", 30)).toEqual({ hue: true, speed: true });
    expect(ignoredSettings("rgbMatrix", "cycle_pinwheel", 18)).toEqual({ hue: true, speed: false });
  });
});

// Timing taken from QMK's quantum/rgb_matrix/animations (master): time = timer * k / 256.
describe("QMK timing", () => {
  const sim = (effect: string, ms: number, speed: number) =>
    simulateMatrix(LEDS, { ...params(effect), speed }, ms, [], false).map((c) => c.map(Math.round).join(","));

  it("uses each runner's speed factor", () => {
    // effect_runner_i: k = speed / 4 + 1
    expect(qmkTime("i", 1000, 128)).toBeCloseTo(((1000 * 33) / 256) % 256);
    // effect_runner_dx_dy(_dist): k = speed / 2, about twice as fast as runner_i
    expect(qmkTime("dxdy", 1000, 128)).toBeCloseTo(((1000 * 64) / 256) % 256);
    // effect_runner_sin_cos_i: k = speed / 4
    expect(qmkTime("sincos", 1000, 128)).toBeCloseTo(((1000 * 32) / 256) % 256);
    // flower_blooming: k = speed / 10 + 1
    expect(qmkTime("bloom", 1000, 128)).toBeCloseTo(((1000 * 13) / 256) % 256);
  });

  it("freezes speed/2 and speed/4 clocks at speed 0, like the firmware", () => {
    expect(qmkTime("dxdy", 5000, 0)).toBe(0);
    expect(qmkTime("sincos", 5000, 0)).toBe(0);
    expect(qmkTime("i", 5000, 0)).toBeGreaterThan(0);
  });

  it("repeats Cycle Pinwheel every 65536 / (speed / 2) ms and Cycle All every 65536 / (speed / 4 + 1) ms", () => {
    expect(sim("cycle_pinwheel", 300 + 65536 / 64, 128)).toEqual(sim("cycle_pinwheel", 300, 128));
    expect(sim("cycle_all", 300 + 65536 / 33, 128)).toEqual(sim("cycle_all", 300, 128));
    expect(sim("cycle_all", 300 + 65536 / 64, 128)).not.toEqual(sim("cycle_all", 300, 128));
  });

  it("breathes once per 256 time units", () => {
    const v = (ms: number) => simulateMatrix(LEDS, params("breathing"), ms, [], false)[0][2];
    expect(v(0)).toBeCloseTo(0);
    expect(v(65536 / 33)).toBeCloseTo(0, 0);
    expect(v(65536 / 33 / 2)).toBeGreaterThan(250);
  });

  it("ignores speed in Digital Rain", () => {
    expect(sim("digital_rain", 4321, 0)).toEqual(sim("digital_rain", 4321, 255));
  });

  it("changes more raindrops per second at a higher speed, and holds them in between", () => {
    const changed = (speed: number) => {
      const a = sim("raindrops", 2000, speed);
      const b = sim("raindrops", 3000, speed);
      return a.filter((c, i) => c !== b[i]).length;
    };
    expect(changed(255)).toBeGreaterThan(changed(0));
    const a = sim("starlight", 5000, 128);
    const b = sim("starlight", 5001, 128);
    expect(a.filter((c, i) => c !== b[i]).length).toBeLessThanOrEqual(1);
  });

  it("colours modifier keys differently in Alphas Mods", () => {
    const out = simulateMatrix(LEDS.slice(0, 2), params("alphas_mods"), 0, [], false, { modifiers: [true, false] });
    expect(out[0][0]).toBe(10 + 128);
    expect(out[1][0]).toBe(10);
  });

  it("reports each effect's clock rate, or null when it runs in real time", () => {
    expect(effectRate("cycle_all", 128)).toBe(33);
    expect(effectRate("cycle_pinwheel", 128)).toBe(64);
    expect(effectRate("riverflow", 128)).toBe(16);
    expect(effectRate("raindrops", 128)).toBe(144);
    expect(effectRate("digital_rain", 128)).toBeNull();
    expect(effectRate("splash", 128)).toBeNull();
  });
});
