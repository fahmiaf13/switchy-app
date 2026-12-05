import { invoke } from "@tauri-apps/api/core";
import { t } from "@/i18n";

/**
 * Command IDs of QMK's live-configuration protocol, version 12
 * (defined in QMK's quantum/via.h).
 */
export const Cmd = {
  GetProtocolVersion: 0x01,
  GetKeyboardValue: 0x02,
  SetKeyboardValue: 0x03,
  DynamicKeymapGetKeycode: 0x04,
  DynamicKeymapSetKeycode: 0x05,
  CustomSetValue: 0x07,
  CustomGetValue: 0x08,
  CustomSave: 0x09,
  MacroGetCount: 0x0c,
  MacroGetBufferSize: 0x0d,
  MacroGetBuffer: 0x0e,
  MacroSetBuffer: 0x0f,
  DynamicKeymapGetLayerCount: 0x11,
  DynamicKeymapGetBuffer: 0x12,
  DynamicKeymapSetBuffer: 0x13,
  Unhandled: 0xff,
} as const;

/** Keyboard value IDs for Get/SetKeyboardValue. */
const KeyboardValue = {
  LayoutOptions: 0x02,
} as const;

/** Lighting channels for custom get/set/save (protocol v12). */
export const Channel = {
  Backlight: 1,
  RgbLight: 2,
  RgbMatrix: 3,
  LedMatrix: 5,
} as const;

/** Value IDs shared by the QMK lighting channels. */
export const LightValue = {
  Brightness: 1,
  Effect: 2,
  EffectSpeed: 3,
  Color: 4,
} as const;

/** Max payload bytes in one buffer transfer: 32-byte report minus 4 header bytes. */
const BUFFER_CHUNK = 28;

export interface DeviceInfo {
  path: string;
  vendorId: number;
  productId: number;
  productName: string;
  manufacturer: string;
}

/** What we read from a keyboard right after connecting. */
export interface KeyboardInfo {
  protocol: number;
  layerCount: number;
  macroCount: number;
}

export const listDevices = () => invoke<DeviceInfo[]>("list_devices");
export const connect = (path: string) => invoke<void>("connect", { path });
export const disconnect = () => invoke<void>("disconnect");

const hex2 = (n: number) => `0x${n.toString(16).padStart(2, "0")}`;

async function send(data: number[]): Promise<number[]> {
  const res = await invoke<number[]>("hid_send", { data });
  if (res[0] === Cmd.Unhandled) {
    throw new Error(t("protocol.unsupported", { cmd: hex2(data[0]) }));
  }
  if (res[0] !== data[0]) {
    throw new Error(t("protocol.unexpected", { res: hex2(res[0]), cmd: hex2(data[0]) }));
  }
  return res;
}

async function readBuffer(cmd: number, totalBytes: number): Promise<number[]> {
  const bytes: number[] = [];
  for (let offset = 0; offset < totalBytes; offset += BUFFER_CHUNK) {
    const size = Math.min(BUFFER_CHUNK, totalBytes - offset);
    const res = await send([cmd, offset >> 8, offset & 0xff, size]);
    bytes.push(...res.slice(4, 4 + size));
  }
  return bytes;
}

/** Writes `bytes` with a buffer command ([cmd, offset hi, offset lo, size, …data]) in chunks. */
async function writeBuffer(cmd: number, bytes: number[], onProgress?: (done: number, total: number) => void): Promise<void> {
  for (let offset = 0; offset < bytes.length; offset += BUFFER_CHUNK) {
    const chunk = bytes.slice(offset, offset + BUFFER_CHUNK);
    await send([cmd, offset >> 8, offset & 0xff, chunk.length, ...chunk]);
    onProgress?.(Math.min(offset + BUFFER_CHUNK, bytes.length), bytes.length);
  }
}

// ---- General ---------------------------------------------------------------

export async function getProtocolVersion(): Promise<number> {
  const res = await send([Cmd.GetProtocolVersion]);
  return (res[1] << 8) | res[2];
}

export async function getLayoutOptions(): Promise<number> {
  const res = await send([Cmd.GetKeyboardValue, KeyboardValue.LayoutOptions]);
  return ((res[2] << 24) | (res[3] << 16) | (res[4] << 8) | res[5]) >>> 0;
}

export async function setLayoutOptions(value: number): Promise<void> {
  await send([
    Cmd.SetKeyboardValue,
    KeyboardValue.LayoutOptions,
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

// ---- Keymap ----------------------------------------------------------------

export async function getLayerCount(): Promise<number> {
  const res = await send([Cmd.DynamicKeymapGetLayerCount]);
  return res[1];
}

/** Reads the whole dynamic keymap as keymap[layer][row][col]. */
export async function readKeymap(layers: number, rows: number, cols: number): Promise<number[][][]> {
  const bytes = await readBuffer(Cmd.DynamicKeymapGetBuffer, layers * rows * cols * 2);
  const keymap: number[][][] = [];
  let i = 0;
  for (let l = 0; l < layers; l++) {
    const layer: number[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: number[] = [];
      for (let c = 0; c < cols; c++, i += 2) row.push((bytes[i] << 8) | bytes[i + 1]);
      layer.push(row);
    }
    keymap.push(layer);
  }
  return keymap;
}

/**
 * Writes a whole keymap (keymap[layer][row][col]) in 28-byte blocks, far fewer
 * commands than setting every key. Layers are written from layer 0 up.
 */
export async function writeKeymap(keymap: number[][][], onProgress?: (done: number, total: number) => void): Promise<void> {
  const bytes = keymap.flat(2).flatMap((code) => [(code >> 8) & 0xff, code & 0xff]);
  await writeBuffer(Cmd.DynamicKeymapSetBuffer, bytes, onProgress);
}

export async function setKeycode(layer: number, row: number, col: number, keycode: number): Promise<void> {
  await send([Cmd.DynamicKeymapSetKeycode, layer, row, col, keycode >> 8, keycode & 0xff]);
}

// ---- Macros ----------------------------------------------------------------

export async function getMacroCount(): Promise<number> {
  const res = await send([Cmd.MacroGetCount]);
  return res[1];
}

export async function getMacroBufferSize(): Promise<number> {
  const res = await send([Cmd.MacroGetBufferSize]);
  return (res[1] << 8) | res[2];
}

export const readMacroBuffer = (size: number) => readBuffer(Cmd.MacroGetBuffer, size);

export const writeMacroBuffer = (bytes: number[]) => writeBuffer(Cmd.MacroSetBuffer, bytes);

// ---- Lighting (custom values) ----------------------------------------------

export async function getCustomValue(channel: number, valueId: number): Promise<number[]> {
  const res = await send([Cmd.CustomGetValue, channel, valueId]);
  return res.slice(3);
}

export async function setCustomValue(channel: number, valueId: number, ...data: number[]): Promise<void> {
  await send([Cmd.CustomSetValue, channel, valueId, ...data]);
}

export async function saveCustomValues(channel: number): Promise<void> {
  await send([Cmd.CustomSave, channel]);
}
