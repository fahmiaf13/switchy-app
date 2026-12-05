import { describe, expect, it } from "vitest";
import { eventCodeFor, isMacroKeycode, keycodeName, parseKeycode } from "@/lib/keyboard/keycodes";

describe("parseKeycode / keycodeName", () => {
  const cases: [string, number][] = [
    ["KC_A", 0x0004],
    ["KC_1", 0x001e],
    ["KC_ENT", 0x0028],
    ["LT(1, KC_SPC)", 0x412c],
    ["MT(MOD_LCTL|MOD_LSFT, KC_A)", 0x2304],
    ["LSFT(KC_1)", 0x021e],
    ["RCTL(KC_A)", 0x1104],
    ["MO(2)", 0x5222],
    ["TG(1)", 0x5261],
    ["OSM(MOD_LSFT)", 0x52a2],
    ["M3", 0x7703],
    ["QK_GESC", 0x7c16],
  ];

  it.each(cases)("parses %s", (name, code) => {
    expect(parseKeycode(name)).toBe(code);
  });

  it.each(cases)("round-trips %s through its name", (_name, code) => {
    expect(parseKeycode(keycodeName(code))).toBe(code);
  });

  it("accepts short names, aliases, hex and spacing", () => {
    expect(parseKeycode("a")).toBe(0x04);
    expect(parseKeycode("_______")).toBe(0x01);
    expect(parseKeycode("0x0004")).toBe(0x04);
    expect(parseKeycode(" lt( 1 , kc_spc ) ")).toBe(0x412c);
  });

  it("resolves custom keycodes from the definition", () => {
    expect(parseKeycode("MY_KEY", ["MY_KEY"])).toBe(0x7e00);
    expect(keycodeName(0x7e00, ["MY_KEY"])).toBe("MY_KEY");
    expect(keycodeName(0x7e01)).toBe("CUSTOM(1)");
  });

  it("rejects invalid input", () => {
    for (const bad of ["", "nonsense", "LT(16, KC_A)", "MO(32)", "MT(MOD_FOO, KC_A)", "LT(1, MO(2))"]) {
      expect(parseKeycode(bad), bad).toBeNull();
    }
  });
});

describe("isMacroKeycode", () => {
  it("covers exactly M0–M31", () => {
    expect(isMacroKeycode(0x7700)).toBe(true);
    expect(isMacroKeycode(0x771f)).toBe(true);
    expect(isMacroKeycode(0x7720)).toBe(false);
    expect(isMacroKeycode(0x0004)).toBe(false);
  });
});

describe("eventCodeFor", () => {
  it("maps keycodes to KeyboardEvent.code", () => {
    expect(eventCodeFor(0x04)).toBe("KeyA");
    expect(eventCodeFor(0x1e)).toBe("Digit1");
    expect(eventCodeFor(0x27)).toBe("Digit0");
    expect(eventCodeFor(0x3a)).toBe("F1");
    expect(eventCodeFor(0x2c)).toBe("Space");
    expect(eventCodeFor(0xe1)).toBe("ShiftLeft");
  });

  it("uses the tap key of mod-tap and layer-tap keys", () => {
    expect(eventCodeFor(0x2304)).toBe("KeyA");
    expect(eventCodeFor(0x412c)).toBe("Space");
  });

  it("returns null for keys without a physical code", () => {
    expect(eventCodeFor(0x5221)).toBeNull(); // MO(1)
  });
});
