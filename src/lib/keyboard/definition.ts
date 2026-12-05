/** Keyboard definition: the JSON file describing a keyboard's matrix, layout and menus. */
import { invoke } from "@tauri-apps/api/core";
import { t } from "@/i18n";

export type LayoutLabel = string | string[];

export interface KeyboardDefinition {
  name: string;
  vendorId: number;
  productId: number;
  matrix: { rows: number; cols: number };
  keymap: unknown[];
  labels: LayoutLabel[];
  customKeycodes: string[];
  /** Custom UI menus of v3 definitions (used for lighting effect names). */
  menus: unknown[];
  /** True when it comes from the list bundled with the app rather than a file the user loaded. */
  builtin?: boolean;
}

const toId = (v: unknown) => (typeof v === "string" ? parseInt(v, 16) : typeof v === "number" ? v : NaN);

export function parseDefinition(raw: unknown): KeyboardDefinition {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = raw as any;
  if (!d || typeof d !== "object") throw new Error(t("def.notDefinition"));
  const rows = d.matrix?.rows;
  const cols = d.matrix?.cols;
  if (!Number.isInteger(rows) || !Number.isInteger(cols)) throw new Error(t("def.noMatrix"));
  const vendorId = toId(d.vendorId);
  const productId = toId(d.productId);
  if (Number.isNaN(vendorId) || Number.isNaN(productId)) throw new Error(t("def.noIds"));
  return {
    name: typeof d.name === "string" ? d.name : t("def.unnamed"),
    vendorId,
    productId,
    matrix: { rows, cols },
    keymap: Array.isArray(d.layouts?.keymap) ? d.layouts.keymap : [],
    labels: Array.isArray(d.layouts?.labels) ? d.layouts.labels : [],
    customKeycodes: Array.isArray(d.customKeycodes)
      ? d.customKeycodes.map((k: { name?: string; shortName?: string }) => k?.name ?? k?.shortName ?? "")
      : [],
    menus: Array.isArray(d.menus) ? d.menus : [],
  };
}

// ---- Saved definitions -------------------------------------------------------------
// Stored as files in the app data folder (see src-tauri/src/definitions.rs), so
// `tauri dev` and the built app share them. Older versions kept them in the
// webview's localStorage, which is separate per origin; those are moved over
// the first time they are read.

/** localStorage keys used by older versions (newest first). */
const legacyKeys = (vid: number, pid: number) => [`switchy:definition:${vid}:${pid}`, `myvia:definition:${vid}:${pid}`];

function readLegacy(vid: number, pid: number): string | null {
  try {
    for (const key of legacyKeys(vid, pid)) {
      const json = localStorage.getItem(key);
      if (json !== null) return json;
    }
  } catch {
    // storage unavailable
  }
  return null;
}

function clearLegacy(vid: number, pid: number) {
  try {
    for (const key of legacyKeys(vid, pid)) localStorage.removeItem(key);
  } catch {
    // storage unavailable
  }
}

const saveFile = (vid: number, pid: number, json: string) =>
  invoke<void>("definition_save", { vendorId: vid, productId: pid, json });

export async function storeDefinition(raw: unknown, def: KeyboardDefinition): Promise<void> {
  await saveFile(def.vendorId, def.productId, JSON.stringify(raw));
  clearLegacy(def.vendorId, def.productId);
}

/** Loads the saved definition for a keyboard, migrating an old localStorage copy if needed. */
export async function loadStoredDefinition(vid: number, pid: number): Promise<KeyboardDefinition | null> {
  let json = await invoke<string | null>("definition_load", { vendorId: vid, productId: pid }).catch(() => null);
  if (json === null) {
    json = readLegacy(vid, pid);
    if (json === null) return null;
    // Move it to the shared file; keep the old copy if that fails.
    await saveFile(vid, pid, json)
      .then(() => clearLegacy(vid, pid))
      .catch(() => undefined);
  }
  try {
    return parseDefinition(JSON.parse(json));
  } catch {
    return null;
  }
}

/** Looks the keyboard up in the definitions bundled with the app. */
export async function loadBuiltinDefinition(vid: number, pid: number): Promise<KeyboardDefinition | null> {
  try {
    const json = await invoke<string | null>("definition_builtin", { vendorId: vid, productId: pid });
    return json === null ? null : { ...parseDefinition(JSON.parse(json)), builtin: true };
  } catch {
    return null;
  }
}

/** The definition to use for a keyboard: one the user loaded, else a bundled one, else none. */
export async function findDefinition(vid: number, pid: number): Promise<KeyboardDefinition | null> {
  return (await loadStoredDefinition(vid, pid)) ?? (await loadBuiltinDefinition(vid, pid));
}

export async function forgetDefinition(vid: number, pid: number): Promise<void> {
  await invoke<void>("definition_forget", { vendorId: vid, productId: pid });
  clearLegacy(vid, pid);
}

// ---- Layout options ----------------------------------------------------------
// Each option takes ceil(log2(choices)) bits; the first option is the most
// significant, the last option sits in the lowest bits (the packing the firmware expects).

export const choiceNames = (label: LayoutLabel): string[] => (typeof label === "string" ? [t("def.no"), t("def.yes")] : label.slice(1));
export const optionTitle = (label: LayoutLabel): string => (typeof label === "string" ? label : label[0]);
const bitsFor = (label: LayoutLabel) => Math.ceil(Math.log2(Math.max(choiceNames(label).length, 1)));

export function packLayoutOptions(choices: number[], labels: LayoutLabel[]): number {
  return labels.reduce<number>((acc, label, i) => acc * 2 ** bitsFor(label) + (choices[i] ?? 0), 0) >>> 0;
}

export function unpackLayoutOptions(value: number, labels: LayoutLabel[]): number[] {
  const choices = new Array<number>(labels.length).fill(0);
  let v = value >>> 0;
  for (let i = labels.length - 1; i >= 0; i--) {
    const size = 2 ** bitsFor(labels[i]);
    choices[i] = v % size;
    v = Math.floor(v / size);
  }
  return choices;
}
