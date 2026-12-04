import { beforeEach, describe, expect, it } from "vitest";
import {
  choiceNames,
  forgetDefinition,
  loadStoredDefinition,
  packLayoutOptions,
  parseDefinition,
  storeDefinition,
  unpackLayoutOptions,
} from "./definition";

const RAW = {
  name: "ESSENTIAL65W",
  vendorId: "0x36B0",
  productId: "0x31C1",
  matrix: { rows: 5, cols: 15 },
  layouts: { keymap: [["0,0"]], labels: ["Split Backspace", ["Bottom row", "ANSI", "Tsangan", "WKL"]] },
  customKeycodes: [{ name: "MY_KEY" }],
};

/** Minimal in-memory localStorage for Node. */
function installLocalStorage() {
  const data = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  } as Storage;
  return data;
}

describe("parseDefinition", () => {
  it("reads ids, matrix, layout and custom keycodes", () => {
    const def = parseDefinition(RAW);
    expect(def.vendorId).toBe(0x36b0);
    expect(def.productId).toBe(0x31c1);
    expect(def.matrix).toEqual({ rows: 5, cols: 15 });
    expect(def.labels).toHaveLength(2);
    expect(def.customKeycodes).toEqual(["MY_KEY"]);
  });

  it("rejects files that are not keyboard definitions", () => {
    expect(() => parseDefinition(null)).toThrow();
    expect(() => parseDefinition({ ...RAW, matrix: undefined })).toThrow();
    expect(() => parseDefinition({ ...RAW, vendorId: undefined })).toThrow();
  });
});

describe("layout options", () => {
  const labels = RAW.layouts.labels;

  it("packs the first option into the highest bits", () => {
    // "Split Backspace" uses 1 bit, "Bottom row" (3 choices) uses 2 bits.
    expect(packLayoutOptions([1, 2], labels)).toBe(0b110);
    expect(unpackLayoutOptions(0b110, labels)).toEqual([1, 2]);
  });

  it("round-trips every combination", () => {
    for (let a = 0; a < 2; a++) {
      for (let b = 0; b < 3; b++) {
        expect(unpackLayoutOptions(packLayoutOptions([a, b], labels), labels)).toEqual([a, b]);
      }
    }
  });

  it("names yes/no options and multi-choice options", () => {
    expect(choiceNames(labels[1])).toEqual(["ANSI", "Tsangan", "WKL"]);
    expect(choiceNames(labels[0])).toHaveLength(2);
  });
});

describe("stored definitions", () => {
  let data: Map<string, string>;
  beforeEach(() => {
    data = installLocalStorage();
  });

  it("stores and loads by vendor/product id", () => {
    storeDefinition(RAW, parseDefinition(RAW));
    expect(loadStoredDefinition(0x36b0, 0x31c1)?.name).toBe("ESSENTIAL65W");
    expect(loadStoredDefinition(1, 2)).toBeNull();
  });

  it("migrates definitions saved under the old myvia: key", () => {
    data.set("myvia:definition:14000:12737", JSON.stringify(RAW));
    expect(loadStoredDefinition(0x36b0, 0x31c1)?.name).toBe("ESSENTIAL65W");
    expect(data.has("switchy:definition:14000:12737")).toBe(true);
    expect(data.has("myvia:definition:14000:12737")).toBe(false);
  });

  it("forgets both the new and the old key", () => {
    data.set("myvia:definition:14000:12737", "{}");
    data.set("switchy:definition:14000:12737", "{}");
    forgetDefinition(0x36b0, 0x31c1);
    expect(data.size).toBe(0);
  });
});
