/**
 * Backup & restore of everything a keyboard stores that Switchy can change:
 * the keymap of every layer, layout options, lighting and the raw macro buffer.
 *
 * A backup is a JSON file. `parseBackup` validates it fully before anything is
 * written, and `checkRestore` refuses backups made from a different keyboard.
 */
import * as keyboard from "./protocol";
import { Channel, LightValue } from "./protocol";
import { hex4 } from "@/lib/format";
import { t } from "@/i18n";

export const BACKUP_FORMAT = 1;

export interface LightingBackup {
  channel: number;
  brightness: number;
  effect: number;
  /** null for channels without a speed (Backlight). */
  speed: number | null;
  /** null for channels without colour (LED Matrix, Backlight). */
  hue: number | null;
  sat: number | null;
}

export interface Backup {
  app: "switchy";
  format: typeof BACKUP_FORMAT;
  createdAt: string;
  keyboard: { name: string; vendorId: number; productId: number };
  matrix: { rows: number; cols: number };
  /** keymap[layer][row][col] */
  keymap: number[][][];
  layoutOptions: number | null;
  lighting: LightingBackup[];
  /** Raw dynamic macro buffer (NUL-separated macros), or null if the keyboard has none. */
  macros: number[] | null;
}

/** What each lighting channel supports (matches features/lighting/channels.ts). */
const CHANNEL_CAPS: Record<number, { speed: boolean; color: boolean }> = {
  [Channel.Backlight]: { speed: false, color: false },
  [Channel.RgbLight]: { speed: true, color: true },
  [Channel.RgbMatrix]: { speed: true, color: true },
  [Channel.LedMatrix]: { speed: true, color: false },
};

const MATRIX_MAX = 32;
const MAX_LAYERS = 32;

// ---- Create -------------------------------------------------------------------------

interface CreateOptions {
  device: keyboard.DeviceInfo;
  info: keyboard.KeyboardInfo;
  rows: number;
  cols: number;
}

/** Reads the keyboard and returns a backup of it. */
export async function createBackup({ device, info, rows, cols }: CreateOptions): Promise<Backup> {
  const keymap = await keyboard.readKeymap(info.layerCount, rows, cols);

  let layoutOptions: number | null = null;
  try {
    layoutOptions = await keyboard.getLayoutOptions();
  } catch {
    // keyboard without layout options
  }

  const lighting: LightingBackup[] = [];
  for (const [id, caps] of Object.entries(CHANNEL_CAPS)) {
    const channel = Number(id);
    try {
      const [brightness] = await keyboard.getCustomValue(channel, LightValue.Brightness);
      const [effect] = await keyboard.getCustomValue(channel, LightValue.Effect);
      const [speed] = caps.speed ? await keyboard.getCustomValue(channel, LightValue.EffectSpeed) : [null];
      const [hue, sat] = caps.color ? await keyboard.getCustomValue(channel, LightValue.Color) : [null, null];
      lighting.push({ channel, brightness, effect, speed, hue, sat });
    } catch {
      // channel not supported by this keyboard
    }
  }

  let macros: number[] | null = null;
  if (info.macroCount > 0) {
    try {
      const buffer = await keyboard.readMacroBuffer(await keyboard.getMacroBufferSize());
      macros = trimMacroBuffer(buffer, info.macroCount);
    } catch {
      // keyboard without a readable macro buffer
    }
  }

  return {
    app: "switchy",
    format: BACKUP_FORMAT,
    createdAt: new Date().toISOString(),
    keyboard: { name: device.productName, vendorId: device.vendorId, productId: device.productId },
    matrix: { rows, cols },
    keymap,
    layoutOptions,
    lighting,
    macros,
  };
}

/**
 * Keeps the macro buffer up to and including the terminator of the last macro,
 * so the file stays small and a restore still ends every macro with NUL.
 */
export function trimMacroBuffer(buffer: number[], count: number): number[] {
  let seen = 0;
  for (let i = 0; i < buffer.length; i++) {
    if (buffer[i] === 0 && ++seen === count) return buffer.slice(0, i + 1);
  }
  return buffer;
}

/** The backup as the text saved to disk (ids in hex so the file is readable). */
export function serializeBackup(backup: Backup): string {
  const { keyboard: kb, ...rest } = backup;
  return JSON.stringify(
    { ...rest, keyboard: { name: kb.name, vendorId: `0x${hex4(kb.vendorId)}`, productId: `0x${hex4(kb.productId)}` } },
    null,
    2,
  );
}

/** A file name like "switchy-ESSENTIAL65W-2026-12-05.json". */
export function backupFileName(backup: Backup): string {
  const name = backup.keyboard.name.replace(/[^\w-]+/g, "_").replace(/^_+|_+$/g, "") || "keyboard";
  return `switchy-${name}-${backup.createdAt.slice(0, 10)}.json`;
}

// ---- Parse & check ---------------------------------------------------------------------

const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isByte = (v: unknown): v is number => isInt(v, 0, 255);
const toId = (v: unknown) => (typeof v === "string" ? parseInt(v, 16) : typeof v === "number" ? v : NaN);

/** Parses and fully validates a backup file. Throws a readable error if it is not a valid backup. */
export function parseBackup(text: string): Backup {
  const fail = (detail: string): never => {
    throw new Error(t("backup.invalid", { detail }));
  };
  let d: Record<string, unknown>;
  try {
    d = JSON.parse(text);
  } catch {
    return fail("not JSON");
  }
  if (!d || typeof d !== "object" || d.app !== "switchy") fail("not a Switchy backup");
  if (d.format !== BACKUP_FORMAT) fail(`unsupported format ${String(d.format)}`);

  const kb = d.keyboard as Record<string, unknown> | undefined;
  const vendorId = toId(kb?.vendorId);
  const productId = toId(kb?.productId);
  if (!isInt(vendorId, 0, 0xffff) || !isInt(productId, 0, 0xffff)) fail("keyboard id");

  const matrix = d.matrix as Record<string, unknown> | undefined;
  const rows = matrix?.rows;
  const cols = matrix?.cols;
  if (!isInt(rows, 1, MATRIX_MAX) || !isInt(cols, 1, MATRIX_MAX)) fail("matrix size");

  const keymap = d.keymap;
  const validKeymap =
    Array.isArray(keymap) &&
    keymap.length >= 1 &&
    keymap.length <= MAX_LAYERS &&
    keymap.every(
      (layer) =>
        Array.isArray(layer) &&
        layer.length === rows &&
        layer.every((row) => Array.isArray(row) && row.length === cols && row.every((code) => isInt(code, 0, 0xffff))),
    );
  if (!validKeymap) fail("keymap");

  const layoutOptions = d.layoutOptions ?? null;
  if (layoutOptions !== null && !isInt(layoutOptions, 0, 0xffffffff)) fail("layout options");

  const lighting = d.lighting ?? [];
  const validLighting =
    Array.isArray(lighting) &&
    lighting.every((l) => {
      const caps = CHANNEL_CAPS[l?.channel];
      return (
        caps &&
        isByte(l.brightness) &&
        isByte(l.effect) &&
        (caps.speed ? isByte(l.speed) : l.speed === null || l.speed === undefined) &&
        (caps.color ? isByte(l.hue) && isByte(l.sat) : true)
      );
    });
  if (!validLighting) fail("lighting");

  const macros = d.macros ?? null;
  if (macros !== null && !(Array.isArray(macros) && macros.length <= 0xffff && macros.every(isByte))) fail("macros");

  return {
    app: "switchy",
    format: BACKUP_FORMAT,
    createdAt: typeof d.createdAt === "string" ? d.createdAt : "",
    keyboard: { name: typeof kb?.name === "string" ? kb.name : "", vendorId, productId },
    matrix: { rows: rows as number, cols: cols as number },
    keymap: keymap as number[][][],
    layoutOptions: layoutOptions as number | null,
    lighting: (lighting as LightingBackup[]).map((l) => ({
      channel: l.channel,
      brightness: l.brightness,
      effect: l.effect,
      speed: l.speed ?? null,
      hue: l.hue ?? null,
      sat: l.sat ?? null,
    })),
    macros: macros as number[] | null,
  };
}

export interface RestoreCheck {
  /** Reasons the backup cannot be restored on this keyboard. */
  errors: string[];
  /** Things that will be skipped or only partly restored. */
  warnings: string[];
}

interface CheckOptions {
  device: keyboard.DeviceInfo;
  info: keyboard.KeyboardInfo;
  /** Matrix size known for the connected keyboard (from its definition), if any. */
  matrix: { rows: number; cols: number } | null;
}

/** Whether a backup fits the connected keyboard. */
export function checkRestore(backup: Backup, { device, info, matrix }: CheckOptions): RestoreCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  const id = (v: number, p: number) => `${hex4(v)}:${hex4(p)}`;

  if (backup.keyboard.vendorId !== device.vendorId || backup.keyboard.productId !== device.productId) {
    errors.push(
      t("backup.otherKeyboard", {
        backup: `${backup.keyboard.name} (${id(backup.keyboard.vendorId, backup.keyboard.productId)})`,
        kb: `${device.productName} (${id(device.vendorId, device.productId)})`,
      }),
    );
  }
  if (matrix && (matrix.rows !== backup.matrix.rows || matrix.cols !== backup.matrix.cols)) {
    errors.push(
      t("backup.otherMatrix", {
        backup: `${backup.matrix.rows}×${backup.matrix.cols}`,
        kb: `${matrix.rows}×${matrix.cols}`,
      }),
    );
  }
  if (backup.keymap.length !== info.layerCount) {
    warnings.push(
      t("backup.layerCount", { backup: backup.keymap.length, kb: info.layerCount, n: Math.min(backup.keymap.length, info.layerCount) }),
    );
  }
  if (backup.macros && info.macroCount === 0) warnings.push(t("backup.noMacros"));
  return { errors, warnings };
}

// ---- Restore ---------------------------------------------------------------------------

export interface RestoreResult {
  layers: number;
  lightingChannels: number;
  macros: boolean;
  /** Parts that were in the backup but could not be written. */
  skipped: string[];
}

/** Writes a (checked) backup to the keyboard. Lighting is saved so it survives unplugging. */
export async function restoreBackup(
  backup: Backup,
  info: keyboard.KeyboardInfo,
  onProgress?: (done: number, total: number) => void,
): Promise<RestoreResult> {
  const skipped: string[] = [];
  const layers = Math.min(backup.keymap.length, info.layerCount);
  await keyboard.writeKeymap(backup.keymap.slice(0, layers), onProgress);

  if (backup.layoutOptions !== null) {
    try {
      await keyboard.setLayoutOptions(backup.layoutOptions);
    } catch {
      skipped.push(t("backup.part.layout"));
    }
  }

  let lightingChannels = 0;
  for (const l of backup.lighting) {
    try {
      await keyboard.setCustomValue(l.channel, LightValue.Brightness, l.brightness);
      await keyboard.setCustomValue(l.channel, LightValue.Effect, l.effect);
      if (l.speed !== null) await keyboard.setCustomValue(l.channel, LightValue.EffectSpeed, l.speed);
      if (l.hue !== null && l.sat !== null) await keyboard.setCustomValue(l.channel, LightValue.Color, l.hue, l.sat);
      await keyboard.saveCustomValues(l.channel);
      lightingChannels++;
    } catch {
      skipped.push(t("backup.part.lighting"));
    }
  }

  let macros = false;
  if (backup.macros && info.macroCount > 0) {
    try {
      const size = await keyboard.getMacroBufferSize();
      if (backup.macros.length > size) throw new Error("macro buffer too small");
      await keyboard.writeMacroBuffer(backup.macros);
      macros = true;
    } catch {
      skipped.push(t("backup.part.macros"));
    }
  }

  return { layers, lightingChannels, macros, skipped: [...new Set(skipped)] };
}
