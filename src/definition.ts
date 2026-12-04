/** Keyboard definition: the JSON file describing a keyboard's matrix, layout and menus. */
import { t } from "./i18n";

export type LayoutLabel = string | string[];

export interface ViaDefinition {
  name: string;
  vendorId: number;
  productId: number;
  matrix: { rows: number; cols: number };
  keymap: unknown[];
  labels: LayoutLabel[];
  customKeycodes: string[];
  /** Custom UI menus of v3 definitions (used for lighting effect names). */
  menus: unknown[];
}

const toId = (v: unknown) => (typeof v === "string" ? parseInt(v, 16) : typeof v === "number" ? v : NaN);

export function parseDefinition(raw: unknown): ViaDefinition {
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

const storageKey = (vid: number, pid: number) => `switchy:definition:${vid}:${pid}`;
/** Key used before the app was named Switchy; migrated on first read. */
const legacyStorageKey = (vid: number, pid: number) => `myvia:definition:${vid}:${pid}`;

export function storeDefinition(raw: unknown, def: ViaDefinition) {
  localStorage.setItem(storageKey(def.vendorId, def.productId), JSON.stringify(raw));
}

/** Reads the saved definition JSON, moving it from the legacy key if needed. */
function readStored(vid: number, pid: number): string | null {
  const json = localStorage.getItem(storageKey(vid, pid));
  if (json !== null) return json;
  const legacy = localStorage.getItem(legacyStorageKey(vid, pid));
  if (legacy === null) return null;
  localStorage.setItem(storageKey(vid, pid), legacy);
  localStorage.removeItem(legacyStorageKey(vid, pid));
  return legacy;
}

export function loadStoredDefinition(vid: number, pid: number): ViaDefinition | null {
  const json = readStored(vid, pid);
  if (!json) return null;
  try {
    return parseDefinition(JSON.parse(json));
  } catch {
    return null;
  }
}

export function forgetDefinition(vid: number, pid: number) {
  localStorage.removeItem(storageKey(vid, pid));
  localStorage.removeItem(legacyStorageKey(vid, pid));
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
