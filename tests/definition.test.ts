import { beforeEach, describe, expect, it, vi } from "vitest";

// Fake app-data folder and bundled list behind the Rust definition_* commands.
const files = new Map<string, string>();
const builtin = new Map<string, string>();
vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async (cmd: string, args: { vendorId: number; productId: number; json?: string }) => {
    const key = `${args.vendorId}-${args.productId}`;
    if (cmd === "definition_load") return files.get(key) ?? null;
    if (cmd === "definition_save") return void files.set(key, args.json!);
    if (cmd === "definition_forget") return void files.delete(key);
    if (cmd === "definition_builtin") return builtin.get(key) ?? null;
    throw new Error(`unexpected command ${cmd}`);
  }),
}));
import {
  choiceNames,
  findDefinition,
  forgetDefinition,
  loadBuiltinDefinition,
  loadStoredDefinition,
  packLayoutOptions,
  parseDefinition,
  storeDefinition,
  unpackLayoutOptions,
} from "@/lib/keyboard/definition";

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
  let local: Map<string, string>;
  beforeEach(() => {
    files.clear();
    local = installLocalStorage();
  });

  it("stores and loads by vendor/product id", async () => {
    await storeDefinition(RAW, parseDefinition(RAW));
    expect(files.has(`${0x36b0}-${0x31c1}`)).toBe(true);
    expect((await loadStoredDefinition(0x36b0, 0x31c1))?.name).toBe("ESSENTIAL65W");
    expect(await loadStoredDefinition(1, 2)).toBeNull();
  });

  it.each(["switchy:definition:14000:12737", "myvia:definition:14000:12737"])(
    "moves a definition saved in localStorage (%s) to the shared file",
    async (key) => {
      local.set(key, JSON.stringify(RAW));
      expect((await loadStoredDefinition(0x36b0, 0x31c1))?.name).toBe("ESSENTIAL65W");
      expect(files.has(`${0x36b0}-${0x31c1}`)).toBe(true);
      expect(local.size).toBe(0);
    },
  );

  it("prefers the shared file over an old localStorage copy", async () => {
    files.set(`${0x36b0}-${0x31c1}`, JSON.stringify(RAW));
    local.set("myvia:definition:14000:12737", JSON.stringify({ ...RAW, name: "old" }));
    expect((await loadStoredDefinition(0x36b0, 0x31c1))?.name).toBe("ESSENTIAL65W");
  });

  it("forgets the file and any old copies", async () => {
    files.set(`${0x36b0}-${0x31c1}`, "{}");
    local.set("myvia:definition:14000:12737", "{}");
    local.set("switchy:definition:14000:12737", "{}");
    await forgetDefinition(0x36b0, 0x31c1);
    expect(files.size).toBe(0);
    expect(local.size).toBe(0);
  });
});

describe("built-in definitions", () => {
  beforeEach(() => {
    files.clear();
    builtin.clear();
    installLocalStorage();
  });

  it("finds a bundled definition and marks it as built-in", async () => {
    builtin.set(`${0x36b0}-${0x31c1}`, JSON.stringify(RAW));
    const def = await loadBuiltinDefinition(0x36b0, 0x31c1);
    expect(def?.name).toBe("ESSENTIAL65W");
    expect(def?.builtin).toBe(true);
    expect(await loadBuiltinDefinition(1, 2)).toBeNull();
  });

  it("ignores a broken bundled entry", async () => {
    builtin.set(`${0x36b0}-${0x31c1}`, "{");
    expect(await loadBuiltinDefinition(0x36b0, 0x31c1)).toBeNull();
  });

  it("prefers the user's own definition over the bundled one", async () => {
    builtin.set(`${0x36b0}-${0x31c1}`, JSON.stringify({ ...RAW, name: "bundled" }));
    expect((await findDefinition(0x36b0, 0x31c1))?.name).toBe("bundled");
    files.set(`${0x36b0}-${0x31c1}`, JSON.stringify(RAW));
    const def = await findDefinition(0x36b0, 0x31c1);
    expect(def?.name).toBe("ESSENTIAL65W");
    expect(def?.builtin).toBeUndefined();
    expect(await findDefinition(1, 2)).toBeNull();
  });
});
