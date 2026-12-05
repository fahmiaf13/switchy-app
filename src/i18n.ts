/**
 * Tiny i18n: English (default) and Indonesian.
 *
 * `t(key, params)` works anywhere (also outside React); components call
 * `useLang()` so they re-render when the language changes. Placeholders are
 * written as {name}.
 */
import { useSyncExternalStore } from "react";
import { invoke } from "@tauri-apps/api/core";

export type Lang = "en" | "id";
export const LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "EN" },
  { id: "id", label: "ID" },
];

const en = {
  // App
  "app.subtitle": "QMK keyboard configurator",
  "app.language": "Language",
  "tab.keymap": "Keymap",
  "tab.macro": "Macro",
  "tab.lighting": "Lighting",
  "tab.inDevelopment": "In development",
  "devices.title": "Devices",
  "devices.rescan": "Rescan",
  "devices.empty": 'Plug in a compatible QMK keyboard, then click "Rescan".',
  "devices.connect": "Connect",
  "devices.disconnect": "Disconnect",
  "devices.layers": "{n} layers",
  "devices.macros": "{n} macros",
  "devices.protocol": "Protocol v{n}",
  "status.scanning": "Scanning for keyboards…",
  "status.found": "{n} keyboard(s) found",
  "status.noneFound": "No compatible keyboard detected",
  "status.connecting": "Connecting to {name}…",
  "status.connected": "Connected to {name}",
  "status.needDefinition": " · load the keyboard's definition file for the physical layout",
  "status.oldProtocol": " · Warning: old firmware protocol (<12), some keycodes may be wrong",
  "status.disconnecting": "Disconnecting…",
  "status.disconnected": "Disconnected",
  "status.unplugged": "{name} was unplugged",
  "status.readingDefinition": "Reading definition…",
  "status.definitionMismatch": "Definition is for {def}, but this keyboard is {kb}",
  "status.definitionLoaded": 'Definition "{name}" loaded and saved for this keyboard',
  "status.definitionForgotten": "Definition removed; keymap shown as a matrix",
  "status.readingKeymap": "Reading keymap…",
  "status.keymapRead": "Keymap read: {layers} layers, {rows}×{cols}",
  "status.selectKeyFirst": "Select a key on the keyboard first, then pick a keycode",
  "status.saving": "Saving…",
  "status.assigned": "Layer {layer} [{row},{col}] → {code}",
  "status.savingLayout": "Saving layout options…",
  "status.layoutSaved": "Layout options saved",
  "keymap.definition": "Definition:",
  "keymap.rows": "Rows",
  "keymap.cols": "Columns",
  "keymap.read": "Read keymap",
  "keymap.matrixInvalid": "Rows and columns must be whole numbers from 1 to {max}",
  "keymap.loadDefinition": "Load keyboard definition (.json)",
  "keymap.changeDefinition": "Change definition",
  "keymap.forgetDefinition": "Forget definition",
  "keymap.layer": "Layer {n}",
  "keymap.selected": "Selected: layer {layer}, row {row}, column {col} =",
  "keymap.pickBelow": "— pick a new keycode below",
  "keymap.clickKey": "Click a key on the keyboard to change it.",
  "keymap.outsideMatrix": "outside matrix",
  // Keycode picker
  "picker.title": "Pick a keycode",
  "picker.selectKeyFirst": "Select a key on the keyboard first",
  "picker.custom": "Custom keycode",
  "picker.apply": "Apply",
  "picker.unknown": "Unknown keycode",
  "picker.macroInDevelopment": "Macro keys are still in development",
  "picker.none": "None",
  "group.basic": "Basic",
  "group.mods": "Modifiers & Navigation",
  "group.fn": "F-keys & Numpad",
  "group.media": "Media",
  "group.layer": "Layer",
  "group.lighting": "Lighting",
  "group.macro": "Macro",
  "group.special": "Special",
  "layerHelp.MO": "Active while held",
  "layerHelp.TG": "Toggle on/off",
  "layerHelp.TO": "Switch to this layer",
  "layerHelp.OSL": "Active for the next key press only",
  "layerHelp.DF": "Set as default layer",
  "layerHelp.TT": "Hold = MO, tap repeatedly = TG",
  // Definition
  "def.notDefinition": "File is not a keyboard definition",
  "def.noMatrix": "Definition has no matrix.rows / matrix.cols",
  "def.noIds": "Definition has no vendorId / productId",
  "def.unnamed": "Unnamed",
  "def.no": "No",
  "def.yes": "Yes",
  // Keyboard protocol
  "protocol.unsupported": "Keyboard does not support command {cmd}",
  "protocol.unexpected": "Unexpected response {res} for command {cmd}",
  // Macros
  "macro.unknownKeycode": "Unknown keycode: {name}",
  "macro.basicOnly": "Macros only support basic keycodes (not {name})",
  "macro.asciiOnly": 'Character "{c}" is not supported (ASCII only)',
  "macro.unclosed": '"{" at position {pos} is not closed',
  "macro.reading": "Reading macros…",
  "macro.read": "{n} macros read",
  "macro.saving": "Saving macros…",
  "macro.saved": "Macros saved to keyboard",
  "macro.none": "This keyboard doesn't provide dynamic macros.",
  "macro.title": "Macro",
  "macro.reload": "Reload",
  "macro.save": "Save macros",
  "macro.bytes": "{used} / {size} bytes",
  "macro.howTo": "How to write macros",
  "macro.help.textExample": "hello world",
  "macro.help.text": "types the text as-is (ASCII)",
  "macro.help.tap": "taps a single key",
  "macro.help.chord": "chord: press in order, release in reverse (Ctrl+C)",
  "macro.help.hold": "holds a key,",
  "macro.help.release": "releases a key",
  "macro.help.delay": "waits 500 ms",
  "macro.help.escape": 'types a literal "{"',
  "macro.help.assign": 'Assign macros to keys in the Keymap tab → "Macro" category (M0, M1, …).',
  "macro.unsaved": "unsaved",
  "macro.empty": "Empty",
  // Lighting
  "light.title": "Lighting",
  "light.detecting": "Detecting lighting…",
  "light.detected": "Lighting detected: {list}",
  "light.noneStatus": "No adjustable lighting found",
  "light.none": "This keyboard doesn't report any lighting features (or its firmware is too old).",
  "light.firmwareRange": "Firmware has effects #0–#{max}.",
  "light.builtinMismatch":
    " The built-in QMK list has #0–#{listMax}, so some effects aren't enabled in this firmware and effect names may not match. Load the keyboard's definition file for accurate names.",
  "light.sourceDefinition": "keyboard definition",
  "light.sourceBuiltin": "built-in QMK list",
  "light.rejected": "Error: keyboard rejected effect {name} (#{wanted}) and is using #{actual}. This effect isn't in the firmware.",
  "light.effectActive": "{channel}: effect {name} (#{n}) active",
  "light.saved": "{channel}: settings saved to keyboard",
  "light.save": "Save",
  "light.brightness": "Brightness",
  "light.breathing": "Breathing effect",
  "light.effect": "Effect",
  "light.off": "0 = off",
  "light.speed": "Effect speed",
  "light.hue": "Color (hue)",
  "light.saturation": "Saturation",
  "light.hint": 'Changes show on the keyboard right away but are temporary: they are undone when you disconnect or close Switchy unless you click "Save".',
  "light.unsaved": "Unsaved changes",
  "light.revert": "Revert",
  "light.revertHint": "Put back the last saved lighting",
  "light.reverted": "{channel}: changes reverted",
  "light.notInList": "#{n} (not in list)",
  "light.prev": "Previous effect",
  "light.next": "Next effect",
  "light.noMatch": "No matches",
  "light.namesFrom": "Effect names from {source}.",
  "light.definitionMismatch":
    " The keyboard definition only lists #0–#{listMax}, so the firmware has an effect the definition doesn't name and some names may be off by one.",
  "light.reactiveTag": "Reacts to typing",
  "light.reactiveNote": "This effect only lights the keys you press, so the keyboard stays dark until you type.",
  // Getting started (no keyboard connected)
  "start.title": "Connect your keyboard to get started",
  "start.subtitle": "Switchy works with QMK keyboards whose firmware can be configured live over USB.",
  "start.step1.title": "Plug it in",
  "start.step1.text": "Use a USB cable. Switchy talks to the keyboard over USB, not Bluetooth or 2.4 GHz.",
  "start.step2.title": "Click Connect",
  "start.step2.text": 'Pick your keyboard in the list above. Not there? Click "Rescan".',
  "start.step3.title": "Load its definition",
  "start.step3.text": "Optional: the keyboard's definition .json file (from its maker) shows its real layout and effect names.",
  // Effect preview
  "preview.title": "Preview",
  "preview.off": "Off",
  "preview.note": "Simulated preview; the real LEDs may look slightly different.",
  "preview.reactive": "Type on your keyboard or click a key here to trigger the effect.",
  "preview.generic": "Showing a generic 60% layout; load the keyboard definition to see your keyboard.",
  "preview.ignoresHue": "This effect picks its own colors, so Color (hue) has no effect.",
  "preview.ignoresSpeed": "This effect isn't animated, so Effect speed has no effect.",
};

export type Key = keyof typeof en;

const id: Record<Key, string> = {
  "app.subtitle": "Konfigurator keyboard QMK",
  "app.language": "Bahasa",
  "tab.keymap": "Keymap",
  "tab.macro": "Macro",
  "tab.lighting": "Lampu",
  "tab.inDevelopment": "Sedang dikembangkan",
  "devices.title": "Perangkat",
  "devices.rescan": "Pindai ulang",
  "devices.empty": 'Colokkan keyboard QMK yang kompatibel lalu klik "Pindai ulang".',
  "devices.connect": "Hubungkan",
  "devices.disconnect": "Putuskan",
  "devices.layers": "{n} layer",
  "devices.macros": "{n} macro",
  "devices.protocol": "Protokol v{n}",
  "status.scanning": "Mencari keyboard…",
  "status.found": "{n} keyboard ditemukan",
  "status.noneFound": "Tidak ada keyboard kompatibel yang terdeteksi",
  "status.connecting": "Menghubungkan ke {name}…",
  "status.connected": "Terhubung ke {name}",
  "status.needDefinition": " · muat file definisi keyboard untuk tampilan fisik",
  "status.oldProtocol": " · Peringatan: protokol firmware lama (<12), sebagian keycode bisa salah",
  "status.disconnecting": "Memutuskan…",
  "status.disconnected": "Terputus",
  "status.unplugged": "{name} dicabut",
  "status.readingDefinition": "Membaca definisi…",
  "status.definitionMismatch": "Definisi untuk {def}, tapi keyboard ini {kb}",
  "status.definitionLoaded": 'Definisi "{name}" dimuat dan disimpan untuk keyboard ini',
  "status.definitionForgotten": "Definisi dihapus; keymap tampil sebagai matrix",
  "status.readingKeymap": "Membaca keymap…",
  "status.keymapRead": "Keymap terbaca: {layers} layer, {rows}×{cols}",
  "status.selectKeyFirst": "Pilih dulu tombol di keyboard, lalu pilih keycode",
  "status.saving": "Menyimpan…",
  "status.assigned": "Layer {layer} [{row},{col}] → {code}",
  "status.savingLayout": "Menyimpan opsi layout…",
  "status.layoutSaved": "Opsi layout disimpan",
  "keymap.definition": "Definisi:",
  "keymap.rows": "Baris",
  "keymap.cols": "Kolom",
  "keymap.read": "Baca keymap",
  "keymap.matrixInvalid": "Baris dan kolom harus bilangan bulat 1 sampai {max}",
  "keymap.loadDefinition": "Muat definisi keyboard (.json)",
  "keymap.changeDefinition": "Ganti definisi",
  "keymap.forgetDefinition": "Lupakan definisi",
  "keymap.layer": "Layer {n}",
  "keymap.selected": "Dipilih: layer {layer}, baris {row}, kolom {col} =",
  "keymap.pickBelow": "— pilih keycode baru di bawah",
  "keymap.clickKey": "Klik tombol di keyboard untuk mengubahnya.",
  "keymap.outsideMatrix": "di luar matrix",
  "picker.title": "Pilih keycode",
  "picker.selectKeyFirst": "Pilih tombol di keyboard dulu",
  "picker.custom": "Keycode bebas",
  "picker.apply": "Terapkan",
  "picker.unknown": "Keycode tidak dikenal",
  "picker.macroInDevelopment": "Tombol macro masih dalam pengembangan",
  "picker.none": "None",
  "group.basic": "Dasar",
  "group.mods": "Modifier & Navigasi",
  "group.fn": "F & Numpad",
  "group.media": "Media",
  "group.layer": "Layer",
  "group.lighting": "Lampu",
  "group.macro": "Macro",
  "group.special": "Khusus",
  "layerHelp.MO": "Aktif selama ditahan",
  "layerHelp.TG": "Toggle nyala/mati",
  "layerHelp.TO": "Pindah ke layer ini",
  "layerHelp.OSL": "Aktif untuk satu tombol berikutnya",
  "layerHelp.DF": "Jadikan layer default",
  "layerHelp.TT": "Tahan = MO, ketuk berkali-kali = TG",
  "def.notDefinition": "File bukan definisi keyboard",
  "def.noMatrix": "Definisi tidak berisi matrix.rows / matrix.cols",
  "def.noIds": "Definisi tidak berisi vendorId / productId",
  "def.unnamed": "Tanpa nama",
  "def.no": "Tidak",
  "def.yes": "Ya",
  "protocol.unsupported": "Keyboard tidak mendukung perintah {cmd}",
  "protocol.unexpected": "Respons tak terduga {res} untuk perintah {cmd}",
  "macro.unknownKeycode": "Keycode tidak dikenal: {name}",
  "macro.basicOnly": "Macro hanya mendukung keycode dasar (bukan {name})",
  "macro.asciiOnly": 'Karakter "{c}" tidak didukung (hanya ASCII)',
  "macro.unclosed": '"{" di posisi {pos} tidak ditutup',
  "macro.reading": "Membaca macro…",
  "macro.read": "{n} macro terbaca",
  "macro.saving": "Menyimpan macro…",
  "macro.saved": "Macro tersimpan di keyboard",
  "macro.none": "Keyboard ini tidak menyediakan macro dinamis.",
  "macro.title": "Macro",
  "macro.reload": "Muat ulang",
  "macro.save": "Simpan macro",
  "macro.bytes": "{used} / {size} byte",
  "macro.howTo": "Cara menulis macro",
  "macro.help.textExample": "halo dunia",
  "macro.help.text": "mengetik teks apa adanya (ASCII)",
  "macro.help.tap": "menekan satu tombol",
  "macro.help.chord": "kombinasi: tekan berurutan, lepas terbalik (Ctrl+C)",
  "macro.help.hold": "tahan tombol,",
  "macro.help.release": "lepas tombol",
  "macro.help.delay": "jeda 500 ms",
  "macro.help.escape": 'untuk karakter "{" biasa',
  "macro.help.assign": 'Pasang macro ke tombol lewat tab Keymap → kategori "Macro" (M0, M1, …).',
  "macro.unsaved": "belum disimpan",
  "macro.empty": "Kosong",
  "light.title": "Lampu",
  "light.detecting": "Mendeteksi lampu…",
  "light.detected": "Lampu terdeteksi: {list}",
  "light.noneStatus": "Tidak ada lampu yang bisa diatur",
  "light.none": "Keyboard ini tidak melaporkan fitur lampu (atau firmware-nya terlalu lama).",
  "light.firmwareRange": "Firmware punya efek #0–#{max}.",
  "light.builtinMismatch":
    " Daftar bawaan QMK punya #0–#{listMax}, jadi sebagian efek tidak diaktifkan di firmware ini dan nama efek bisa tidak cocok. Muat file definisi keyboard untuk nama yang tepat.",
  "light.sourceDefinition": "definisi keyboard",
  "light.sourceBuiltin": "daftar bawaan QMK",
  "light.rejected": "Error: keyboard menolak efek {name} (#{wanted}) dan memakai #{actual}. Efek ini tidak ada di firmware.",
  "light.effectActive": "{channel}: efek {name} (#{n}) aktif",
  "light.saved": "{channel}: pengaturan disimpan ke keyboard",
  "light.save": "Simpan",
  "light.brightness": "Kecerahan",
  "light.breathing": "Efek bernapas (breathing)",
  "light.effect": "Efek",
  "light.off": "0 = mati",
  "light.speed": "Kecepatan efek",
  "light.hue": "Warna (hue)",
  "light.saturation": "Saturasi",
  "light.hint": 'Perubahan langsung terlihat di keyboard tapi bersifat sementara: akan dibatalkan saat keyboard diputuskan atau Switchy ditutup, kecuali Anda klik "Simpan".',
  "light.unsaved": "Belum disimpan",
  "light.revert": "Batalkan",
  "light.revertHint": "Kembalikan pengaturan lampu yang terakhir disimpan",
  "light.reverted": "{channel}: perubahan dibatalkan",
  "light.notInList": "#{n} (tidak ada di daftar)",
  "light.prev": "Efek sebelumnya",
  "light.next": "Efek berikutnya",
  "light.noMatch": "Tidak ditemukan",
  "light.namesFrom": "Nama efek dari {source}.",
  "light.definitionMismatch":
    " Definisi keyboard hanya mencatat #0–#{listMax}, jadi firmware punya efek yang tidak dinamai definisi dan sebagian nama bisa bergeser satu nomor.",
  "light.reactiveTag": "Bereaksi saat mengetik",
  "light.reactiveNote": "Efek ini hanya menyalakan tombol yang ditekan, jadi keyboard tetap gelap sampai Anda mengetik.",
  "start.title": "Hubungkan keyboard untuk mulai",
  "start.subtitle": "Switchy bekerja dengan keyboard QMK yang firmware-nya bisa diatur langsung lewat USB.",
  "start.step1.title": "Colokkan",
  "start.step1.text": "Pakai kabel USB. Switchy berkomunikasi lewat USB, bukan Bluetooth atau 2,4 GHz.",
  "start.step2.title": "Klik Hubungkan",
  "start.step2.text": 'Pilih keyboard di daftar atas. Tidak ada? Klik "Pindai ulang".',
  "start.step3.title": "Muat definisinya",
  "start.step3.text": "Opsional: file definisi .json keyboard (dari pembuatnya) menampilkan layout asli dan nama efeknya.",
  "preview.title": "Pratinjau",
  "preview.off": "Mati",
  "preview.note": "Pratinjau simulasi; lampu asli bisa terlihat sedikit berbeda.",
  "preview.reactive": "Ketik di keyboard Anda atau klik tombol di sini untuk memicu efek.",
  "preview.generic": "Menampilkan layout 60% umum; muat definisi keyboard untuk melihat keyboard Anda.",
  "preview.ignoresHue": "Efek ini memakai warnanya sendiri, jadi Warna (hue) tidak berpengaruh.",
  "preview.ignoresSpeed": "Efek ini tidak beranimasi, jadi Kecepatan efek tidak berpengaruh.",
};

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

/** Current language; re-renders the component when it changes. */
export const useLang = () => useSyncExternalStore(subscribe, getLang);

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
