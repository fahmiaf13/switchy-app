import { describe, expect, it } from "vitest";
import { decodeMacro, encodeMacro, splitMacroBuffer } from "@/lib/keyboard/macro";

const ch = (s: string) => [...s].map((c) => c.charCodeAt(0));

describe("encodeMacro", () => {
  it("encodes text, taps, holds and delays", () => {
    expect(encodeMacro("hi{KC_ENT}")).toEqual([...ch("hi"), 1, 1, 0x28]);
    expect(encodeMacro("{+KC_LSFT}a{-KC_LSFT}")).toEqual([1, 2, 0xe1, ...ch("a"), 1, 3, 0xe1]);
    expect(encodeMacro("{250}")).toEqual([1, 4, ...ch("250"), 0x7c]);
  });

  it("presses chords in order and releases them in reverse", () => {
    expect(encodeMacro("{KC_LCTL,KC_C}")).toEqual([1, 2, 0xe0, 1, 2, 0x06, 1, 3, 0x06, 1, 3, 0xe0]);
  });

  it("supports escaped braces and backslashes", () => {
    expect(encodeMacro("\\{x\\\\")).toEqual(ch("{x\\"));
  });

  it("rejects invalid macros", () => {
    expect(() => encodeMacro("{KC_ENT")).toThrow(); // unclosed
    expect(() => encodeMacro("é")).toThrow(); // not ASCII
    expect(() => encodeMacro("{NOPE}")).toThrow(); // unknown keycode
    expect(() => encodeMacro("{MO(1)}")).toThrow(); // not a basic keycode
  });
});

describe("decodeMacro", () => {
  it.each(["hi{KC_ENT}", "{250}", "\\{x\\\\", "{+KC_LSFT}a{-KC_LSFT}"])("round-trips %s", (text) => {
    expect(decodeMacro(encodeMacro(text))).toBe(text);
  });

  it("round-trips bytes of a chord", () => {
    const bytes = encodeMacro("{KC_LCTL,KC_C}");
    expect(encodeMacro(decodeMacro(bytes))).toEqual(bytes);
  });
});

describe("splitMacroBuffer", () => {
  it("splits on NUL and pads to the macro count", () => {
    expect(splitMacroBuffer([104, 0, 105, 105, 0, 0], 3)).toEqual([[104], [105, 105], []]);
    expect(splitMacroBuffer([104, 0], 3)).toEqual([[104], [], []]);
  });

  it("ignores data beyond the macro count", () => {
    expect(splitMacroBuffer([1, 0, 2, 0, 3, 0], 2)).toEqual([[1], [2]]);
  });
});
