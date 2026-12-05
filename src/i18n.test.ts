import { beforeEach, describe, expect, it, vi } from "vitest";

// Fake settings file behind the Rust setting_* commands.
const settings = new Map<string, string>();
vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async (cmd: string, args: { key: string; value?: string }) => {
    if (cmd === "setting_get") return settings.get(args.key) ?? null;
    if (cmd === "setting_set") return void settings.set(args.key, args.value!);
    throw new Error(`unexpected command ${cmd}`);
  }),
}));

// i18n reads its starting language when imported, so load it fresh per test.
async function freshI18n() {
  vi.resetModules();
  return import("./i18n");
}

beforeEach(() => {
  settings.clear();
  const local = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
    removeItem: (k: string) => void local.delete(k),
  } as Storage;
  globalThis.document = { documentElement: { lang: "" } } as unknown as Document;
});

describe("language setting", () => {
  it("defaults to English", async () => {
    const i18n = await freshI18n();
    expect(i18n.getLang()).toBe("en");
    expect(i18n.t("tab.lighting")).toBe("Lighting");
  });

  it("applies the language saved in the settings file", async () => {
    settings.set("lang", "id");
    const i18n = await freshI18n();
    await i18n.loadLangSetting();
    expect(i18n.getLang()).toBe("id");
    expect(i18n.t("tab.lighting")).toBe("Lampu");
    expect(localStorage.getItem("switchy:lang")).toBe("id");
  });

  it("moves an older localStorage choice into the settings file", async () => {
    localStorage.setItem("switchy:lang", "id");
    const i18n = await freshI18n();
    await i18n.loadLangSetting();
    expect(i18n.getLang()).toBe("id");
    expect(settings.get("lang")).toBe("id");
  });

  it("saves a new choice to the settings file", async () => {
    const i18n = await freshI18n();
    i18n.setLang("id");
    await vi.waitFor(() => expect(settings.get("lang")).toBe("id"));
    expect(document.documentElement.lang).toBe("id");
  });
});
