/**
 * Tiny i18n: English (default) and Indonesian.
 *
 * `t(key, params)` works anywhere (also outside React); components call
 * `useLang()` so they re-render when the language changes. Placeholders are
 * written as {name}.
 */
import { useSyncExternalStore } from "react";
import { invoke } from "@tauri-apps/api/core";
import { en, type Key } from "./en";
import { id } from "./id";

export type Lang = "en" | "id";
/** `name` is the language's own name (not translated), for tooltips and screen readers. */
export const LANGS: { id: Lang; label: string; name: string }[] = [
  { id: "en", label: "EN", name: "English" },
  { id: "id", label: "ID", name: "Bahasa Indonesia" },
];

export type { Key };

const DICTS: Record<Lang, Record<Key, string>> = { en, id };

// The language is saved in the app's settings file (shared by `tauri dev` and
// the built app, see src-tauri/src/settings.rs). localStorage keeps a copy so
// the very first render already uses the right language.
export const LANG_STORAGE_KEY = "switchy:lang";
const LANG_SETTING = "lang";
const isLang = (v: unknown): v is Lang => v === "en" || v === "id";

function cacheLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // storage unavailable
  }
}

function initialLang(): Lang {
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (isLang(stored)) return stored;
  } catch {
    // storage unavailable
  }
  return "en";
}

let current: Lang = initialLang();
const listeners = new Set<() => void>();
if (typeof document !== "undefined") document.documentElement.lang = current;

export const getLang = () => current;

function apply(lang: Lang) {
  if (lang === current) return;
  current = lang;
  document.documentElement.lang = lang;
  listeners.forEach((fn) => fn());
}

export function setLang(lang: Lang) {
  apply(lang);
  cacheLang(lang);
  invoke("setting_set", { key: LANG_SETTING, value: lang }).catch(() => {
    // Not running inside Tauri: the localStorage copy is enough.
  });
}

/**
 * Reads the saved language from the settings file at startup. If there is
 * none yet, the current (possibly localStorage) choice is saved there.
 */
export async function loadLangSetting() {
  let saved: unknown;
  try {
    saved = await invoke<string | null>("setting_get", { key: LANG_SETTING });
  } catch {
    return; // not running inside Tauri
  }
  if (isLang(saved)) {
    apply(saved);
    cacheLang(saved);
  } else {
    await invoke("setting_set", { key: LANG_SETTING, value: current }).catch(() => undefined);
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Current language; re-renders the component when it changes. The third
 * argument makes it work in server rendering too (the website renders app
 * components at build time).
 */
export const useLang = () => useSyncExternalStore(subscribe, getLang, getLang);

/**
 * A user-facing message. Pass a function (e.g. `() => t("status.saving")`) so
 * it is re-translated when the language changes; plain strings stay as they are.
 */
export type Message = string | (() => string);
export const renderMessage = (m: Message) => (typeof m === "function" ? m() : m);

export function t(key: Key, params?: Record<string, string | number>): string {
  const text = DICTS[current][key] ?? en[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}
