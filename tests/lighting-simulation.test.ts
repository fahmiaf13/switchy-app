import { describe, expect, it } from "vitest";
import { hsvToRgb, ignoredSettings, isReactive, normaliseEffect, simulateMatrix, simulateStrip } from "@/lib/lighting/simulation";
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
  });
});
